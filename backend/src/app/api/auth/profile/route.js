import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import User from '@/lib/models/User';
import Notification from '@/lib/models/Notification';
import bcrypt from 'bcryptjs';
import { getUserSession } from '@/lib/auth';
import { sendPasswordChangedEmail } from '@/lib/mailer';

// GET /api/auth/profile — lấy profile user hiện tại
export async function GET() {
  try {
    const session = await getUserSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Chưa đăng nhập' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(session.id).select('-password').lean();
    if (!user) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy tài khoản' }, { status: 404 });
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}

// PUT /api/auth/profile — cập nhật thông tin profile
export async function PUT(req) {
  try {
    const session = await getUserSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Chưa đăng nhập' }, { status: 401 });
    }

    await connectToDatabase();
    const body = await req.json();

    // Chỉ cho phép cập nhật các trường an toàn — không cho đổi role, email, password ở đây
    const allowedFields = ['fullName', 'phone', 'dateOfBirth', 'gender', 'address', 'avatar', 'addresses'];
    const updateData = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // Đồng bộ địa chỉ mặc định nếu có mảng addresses
    if (Array.isArray(body.addresses) && body.addresses.length > 0) {
      const defaultAddr = body.addresses.find((a) => a.isDefault) || body.addresses[0];
      if (defaultAddr && defaultAddr.fullAddress) {
        updateData.address = defaultAddr.fullAddress;
      }
    }

    // Đổi mật khẩu riêng — cần currentPassword
    if (body.newPassword) {
      const user = await User.findById(session.id);
      if (!user) {
        return NextResponse.json({ success: false, message: 'Tài khoản không tồn tại' }, { status: 404 });
      }
      if (!body.currentPassword) {
        return NextResponse.json(
          { success: false, message: 'Vui lòng nhập mật khẩu hiện tại' },
          { status: 400 }
        );
      }
      const isMatch = await bcrypt.compare(body.currentPassword, user.password);
      if (!isMatch) {
        return NextResponse.json(
          { success: false, message: 'Mật khẩu hiện tại không đúng' },
          { status: 400 }
        );
      }
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { success: false, message: 'Mật khẩu mới phải có ít nhất 6 ký tự' },
          { status: 400 }
        );
      }
      updateData.password = await bcrypt.hash(body.newPassword, 10);
    }

    const updated = await User.findByIdAndUpdate(
      session.id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy tài khoản' }, { status: 404 });
    }

    let emailSent = false;
    if (body.newPassword) {
      const changedAt = new Date();
      const mailResult = await sendPasswordChangedEmail({
        to: updated.email,
        fullName: updated.fullName,
        changedAt,
      });
      emailSent = Boolean(mailResult?.sent);

      try {
        await Notification.create({
          user: updated._id,
          email: String(updated.email || '').toLowerCase(),
          type: 'password_changed',
          title: 'Đổi mật khẩu thành công',
          message: emailSent
            ? `Mật khẩu tài khoản ${updated.email} đã được cập nhật thành công. Email xác nhận đã được gửi tới hộp thư của bạn.`
            : `Mật khẩu tài khoản ${updated.email} đã được cập nhật thành công. Nếu không phải bạn thực hiện, vui lòng liên hệ ngay hotline 1900 8888.`,
          link: '/account',
          meta: {
            email: updated.email,
            changedAt,
          },
          emailSent,
          isRead: false,
        });
      } catch (notifErr) {
        console.error('Create password changed notification error:', notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      user: updated,
      emailSent,
      message: body.newPassword
        ? emailSent
          ? 'Đổi mật khẩu thành công! Email xác nhận đã được gửi tới hộp thư của bạn.'
          : 'Đổi mật khẩu thành công!'
        : 'Cập nhật thành công',
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}
