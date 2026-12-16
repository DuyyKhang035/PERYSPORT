import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import connectToDatabase from '@/lib/database';
import Contact from '@/lib/models/Contact';
import Notification from '@/lib/models/Notification';
import { getUserSession } from '@/lib/auth';

const GUEST_CONTACT_COOKIE = 'pery_contact_guest';

async function getCustomerFilters() {
  const [userSession, cookieStore] = await Promise.all([getUserSession(), cookies()]);
  const guestToken = cookieStore.get(GUEST_CONTACT_COOKIE)?.value || '';

  const notifConditions = [];
  const contactConditions = [];

  if (userSession?.id) {
    notifConditions.push({ user: userSession.id });
    contactConditions.push({ user: userSession.id });
  }
  if (userSession?.email) {
    const lowerEmail = String(userSession.email).toLowerCase();
    notifConditions.push({ email: lowerEmail });
    contactConditions.push({ email: lowerEmail });
  }
  if (guestToken) {
    contactConditions.push({ guestToken });
  }

  return { notifConditions, contactConditions };
}

export async function GET() {
  try {
    const { notifConditions, contactConditions } = await getCustomerFilters();
    if (notifConditions.length === 0 && contactConditions.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        unreadCount: 0,
      });
    }

    await connectToDatabase();

    const [notifications, contacts] = await Promise.all([
      notifConditions.length > 0
        ? Notification.find({ $or: notifConditions })
            .sort({ createdAt: -1 })
            .limit(30)
            .lean()
        : Promise.resolve([]),
      contactConditions.length > 0
        ? Contact.find({ $or: contactConditions })
            .sort({ updatedAt: -1 })
            .limit(30)
            .lean()
        : Promise.resolve([]),
    ]);

    const mappedNotifications = notifications.map((n) => ({
      _id: String(n._id),
      source: 'notification',
      type: n.type, // 'order_success' | 'password_changed' | 'system'
      title: n.title,
      message: n.message,
      link: n.link || '',
      meta: n.meta || {},
      emailSent: Boolean(n.emailSent),
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    }));

    const mappedContacts = contacts.map((c) => {
      const isReplied = c.status === 'replied';
      const replies =
        Array.isArray(c.replies) && c.replies.length > 0
          ? c.replies
          : c.adminReply
            ? [
                {
                  _id: 'latest',
                  senderName: c.repliedBy || 'PERY SPORT CSKH',
                  content: c.adminReply,
                  createdAt: c.repliedAt,
                },
              ]
            : [];

      return {
        _id: String(c._id),
        source: 'contact',
        type: isReplied ? 'contact_reply' : 'contact_pending',
        title: isReplied ? 'Admin đã phản hồi liên hệ của bạn' : 'Liên hệ đang chờ phản hồi',
        message: isReplied && c.adminReply ? c.adminReply : c.message,
        customerMessage: c.message,
        replies,
        status: c.status,
        isRead: isReplied ? Boolean(c.isReadByCustomer) : true,
        createdAt: c.repliedAt || c.createdAt,
        originalCreatedAt: c.createdAt,
      };
    });

    const combined = [...mappedNotifications, ...mappedContacts]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 40);

    const unreadCount = combined.filter((item) => !item.isRead).length;

    return NextResponse.json({
      success: true,
      data: combined,
      unreadCount,
    });
  } catch (error) {
    console.error('Fetch unified notifications error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi tải thông báo' }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const { notifConditions, contactConditions } = await getCustomerFilters();
    if (notifConditions.length === 0 && contactConditions.length === 0) {
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    await connectToDatabase();
    const body = await req.json();

    if (body.markAll) {
      await Promise.all([
        notifConditions.length > 0
          ? Notification.updateMany({ $or: notifConditions, isRead: false }, { $set: { isRead: true } })
          : Promise.resolve(),
        contactConditions.length > 0
          ? Contact.updateMany(
              { $or: contactConditions, status: 'replied', isReadByCustomer: false },
              { $set: { isReadByCustomer: true } }
            )
          : Promise.resolve(),
      ]);
    } else if (body.id) {
      if (body.source === 'contact') {
        if (contactConditions.length > 0) {
          await Contact.updateOne(
            { _id: body.id, $or: contactConditions },
            { $set: { isReadByCustomer: true } }
          );
        }
      } else {
        if (notifConditions.length > 0) {
          await Notification.updateOne(
            { _id: body.id, $or: notifConditions },
            { $set: { isRead: true } }
          );
        }
      }
    }

    const [unreadNotifs, unreadContacts] = await Promise.all([
      notifConditions.length > 0
        ? Notification.countDocuments({ $or: notifConditions, isRead: false })
        : Promise.resolve(0),
      contactConditions.length > 0
        ? Contact.countDocuments({ $or: contactConditions, status: 'replied', isReadByCustomer: false })
        : Promise.resolve(0),
    ]);

    return NextResponse.json({
      success: true,
      unreadCount: unreadNotifs + unreadContacts,
    });
  } catch (error) {
    console.error('Mark unified notifications read error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi cập nhật thông báo' }, { status: 500 });
  }
}
