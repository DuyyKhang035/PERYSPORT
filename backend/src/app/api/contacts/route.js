import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import connectToDatabase from '@/lib/database';
import Contact from '@/lib/models/Contact';
import { getAdminSession, getUserSession } from '@/lib/auth';

const GUEST_CONTACT_COOKIE = 'pery_contact_guest';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(req) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();
    const { searchParams } = new URL(req.url);

    const status = searchParams.get('status') || 'all';
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '15', 10) || 15));

    const filter = {};
    if (status === 'pending' || status === 'replied') {
      filter.status = status;
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { message: regex },
        { adminReply: regex },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, pendingCount, unreadAdminCount, contacts] = await Promise.all([
      Contact.countDocuments(filter),
      Contact.countDocuments({ status: 'pending' }),
      Contact.countDocuments({ isReadByAdmin: false }),
      Contact.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: contacts,
      summary: {
        pendingCount,
        unreadAdminCount,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('Fetch contacts error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ khi tải phản hồi' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await connectToDatabase();
    const body = await req.json();

    const fullName = String(body.fullName || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const message = String(body.message || '').trim();

    if (!fullName || !phone || !email || !message) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng điền đầy đủ họ tên, số điện thoại, email và nội dung phản hồi.' },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, message: 'Địa chỉ email không hợp lệ.' }, { status: 400 });
    }

    const userSession = await getUserSession();
    const cookieStore = await cookies();
    let guestToken = cookieStore.get(GUEST_CONTACT_COOKIE)?.value || '';
    let shouldSetGuestCookie = false;

    if (!guestToken) {
      guestToken = crypto.randomUUID();
      shouldSetGuestCookie = true;
    }

    const contact = await Contact.create({
      user: userSession?.id || null,
      guestToken,
      fullName,
      phone,
      email,
      message,
      status: 'pending',
      isReadByAdmin: false,
      isReadByCustomer: true,
    });

    if (shouldSetGuestCookie) {
      cookieStore.set(GUEST_CONTACT_COOKIE, guestToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Gửi phản hồi thành công! Quản trị viên sẽ phản hồi bạn trong thời gian sớm nhất.',
        data: contact,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create contact error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi gửi phản hồi' }, { status: 500 });
  }
}
