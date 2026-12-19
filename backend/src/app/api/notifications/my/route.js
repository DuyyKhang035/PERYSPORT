import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Notification from '@/lib/models/Notification';
import { getUserSession } from '@/lib/auth';

async function getCustomerConditions() {
  const userSession = await getUserSession();
  const conditions = [];

  if (userSession?.id) {
    conditions.push({ user: userSession.id });
  }
  if (userSession?.email) {
    conditions.push({ email: String(userSession.email).toLowerCase() });
  }

  return conditions;
}

export async function GET() {
  try {
    const conditions = await getCustomerConditions();
    if (conditions.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        unreadCount: 0,
      });
    }

    await connectToDatabase();
    const filter = { $or: conditions };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    const data = notifications.map((n) => ({
      _id: String(n._id),
      source: 'notification',
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link || '',
      meta: n.meta || {},
      emailSent: Boolean(n.emailSent),
      isRead: Boolean(n.isRead),
      createdAt: n.createdAt,
    }));

    return NextResponse.json({
      success: true,
      data,
      unreadCount,
    });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi tải thông báo' }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const conditions = await getCustomerConditions();
    if (conditions.length === 0) {
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    await connectToDatabase();
    const body = await req.json();
    const baseFilter = { $or: conditions };

    if (body.markAll) {
      await Notification.updateMany({ ...baseFilter, isRead: false }, { $set: { isRead: true } });
    } else if (body.id) {
      await Notification.updateOne({ _id: body.id, ...baseFilter }, { $set: { isRead: true } });
    }

    const unreadCount = await Notification.countDocuments({ ...baseFilter, isRead: false });

    return NextResponse.json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error('Mark notifications read error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi cập nhật thông báo' }, { status: 500 });
  }
}
