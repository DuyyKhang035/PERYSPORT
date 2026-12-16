import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Contact from '@/lib/models/Contact';
import { getAdminSession } from '@/lib/auth';

export async function GET(req, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();
    const { id } = await params;

    const contact = await Contact.findById(id);
    if (!contact) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy phản hồi' }, { status: 404 });
    }

    if (!contact.isReadByAdmin) {
      contact.isReadByAdmin = true;
      await contact.save();
    }

    return NextResponse.json({ success: true, data: contact });
  } catch (error) {
    console.error('Get contact detail error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();
    const { id } = await params;
    const body = await req.json();

    const contact = await Contact.findById(id);
    if (!contact) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy phản hồi' }, { status: 404 });
    }

    if (body.markReadOnly) {
      contact.isReadByAdmin = true;
      await contact.save();
      return NextResponse.json({ success: true, data: contact });
    }

    const replyContent = String(body.reply || '').trim();
    if (!replyContent) {
      return NextResponse.json({ success: false, message: 'Vui lòng nhập nội dung phản hồi gửi đến khách hàng.' }, { status: 400 });
    }

    const senderName = session.name || 'PERY SPORT CSKH';
    const now = new Date();

    contact.replies.push({
      sender: 'admin',
      senderName,
      content: replyContent,
      createdAt: now,
    });
    contact.adminReply = replyContent;
    contact.repliedBy = senderName;
    contact.repliedAt = now;
    contact.status = 'replied';
    contact.isReadByAdmin = true;
    contact.isReadByCustomer = false;

    await contact.save();

    return NextResponse.json({
      success: true,
      message: 'Đã gửi phản hồi đến khách hàng thành công!',
      data: contact,
    });
  } catch (error) {
    console.error('Reply contact error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi gửi phản hồi' }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();
    const { id } = await params;

    const deleted = await Contact.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy phản hồi' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Đã xóa phản hồi thành công' });
  } catch (error) {
    console.error('Delete contact error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi khi xóa phản hồi' }, { status: 500 });
  }
}
