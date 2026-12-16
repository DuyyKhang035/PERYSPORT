import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import connectToDatabase from '@/lib/database';
import Contact from '@/lib/models/Contact';
import { getUserSession } from '@/lib/auth';

const GUEST_CONTACT_COOKIE = 'pery_contact_guest';

async function getCustomerContactConditions() {
  const [userSession, cookieStore] = await Promise.all([getUserSession(), cookies()]);
  const guestToken = cookieStore.get(GUEST_CONTACT_COOKIE)?.value || '';

  const conditions = [];
  if (userSession?.id) {
    conditions.push({ user: userSession.id });
  }
  if (userSession?.email) {
    conditions.push({ email: String(userSession.email).toLowerCase() });
  }
  if (guestToken) {
    conditions.push({ guestToken });
  }

  return conditions;
}

export async function GET() {
  try {
    const conditions = await getCustomerContactConditions();
    if (conditions.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        unreadCount: 0,
      });
    }

    await connectToDatabase();
    const filter = { $or: conditions };

    const [contacts, unreadCount] = await Promise.all([
      Contact.find(filter)
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
      Contact.countDocuments({
        ...filter,
        status: 'replied',
        isReadByCustomer: false,
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: contacts,
      unreadCount,
    });
  } catch (error) {
    console.error('Fetch customer notifications error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi tải thông báo' }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const conditions = await getCustomerContactConditions();
    if (conditions.length === 0) {
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    await connectToDatabase();
    const body = await req.json();
    const baseFilter = { $or: conditions };

    if (body.markAll) {
      await Contact.updateMany(
        { ...baseFilter, status: 'replied', isReadByCustomer: false },
        { $set: { isReadByCustomer: true } }
      );
    } else if (body.id) {
      await Contact.updateOne(
        { _id: body.id, ...baseFilter },
        { $set: { isReadByCustomer: true } }
      );
    }

    const unreadCount = await Contact.countDocuments({
      ...baseFilter,
      status: 'replied',
      isReadByCustomer: false,
    });

    return NextResponse.json({ success: true, unreadCount });
  } catch (error) {
    console.error('Mark customer notifications read error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi cập nhật trạng thái thông báo' }, { status: 500 });
  }
}
