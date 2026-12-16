import nodemailer from 'nodemailer';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVND(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(num);
}

function formatVnDateTime(date = new Date()) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(date));
}

function getTransporter() {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER || '';
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS || '';
  const host = process.env.SMTP_HOST || (user ? 'smtp.gmail.com' : '');
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE !== undefined
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

function getFromAddress() {
  const user = process.env.SMTP_USER || process.env.EMAIL_USER || 'support@perysport.vn';
  return process.env.SMTP_FROM || `PERY SPORT <${user}>`;
}

export async function sendEmail({ to, subject, html, text }) {
  if (!to) {
    return { sent: false, reason: 'MISSING_RECIPIENT' };
  }

  const transporter = getTransporter();
  if (!transporter) {
    console.warn(`[Mailer] SMTP chưa cấu hình (SMTP_USER/SMTP_PASS). Bỏ qua gửi mail tới ${to} (${subject}).`);
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    const info = await transporter.sendMail({
      from: getFromAddress(),
      to,
      subject,
      text,
      html,
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[Mailer] Gửi mail tới ${to} thất bại:`, error?.message || error);
    return { sent: false, reason: 'SEND_FAILED', error: error?.message || 'Unknown error' };
  }
}

export async function sendPasswordChangedEmail({ to, fullName, changedAt = new Date() }) {
  const timeText = formatVnDateTime(changedAt);
  const displayName = escapeHtml(fullName || 'Quý khách');
  const safeEmail = escapeHtml(to);

  const subject = '[PERY SPORT] Xác nhận đổi mật khẩu thành công';
  const text = `Xin chào ${fullName || 'Quý khách'},\n\nMật khẩu tài khoản PERY SPORT (${to}) của bạn vừa được thay đổi thành công vào lúc ${timeText}.\n\nNếu bạn không thực hiện thao tác này, vui lòng liên hệ ngay hotline 1900 8888 hoặc hỗ trợ PERY SPORT để bảo vệ tài khoản.\n\nTrân trọng,\nĐội ngũ PERY SPORT`;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 24px;">
      <div style="background: #10243A; color: #ffffff; padding: 22px 28px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; letter-spacing: 2px; color: #F97316; font-weight: 700; text-transform: uppercase;">PERY SPORT SECURITY</div>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 800;">Đổi Mật Khẩu Thành Công</h1>
      </div>
      <div style="background: #ffffff; padding: 28px; border-radius: 0 0 16px 16px; border: 1px solid #e2e8f0; border-top: none; color: #334155; font-size: 14px; line-height: 1.6;">
        <p style="margin-top: 0;">Xin chào <strong>${displayName}</strong>,</p>
        <p>Mật khẩu đăng nhập cho tài khoản <strong>${safeEmail}</strong> tại <strong>PERY SPORT</strong> đã được cập nhật thành công.</p>
        <div style="background: #f1f5f9; border-left: 4px solid #F97316; padding: 14px 16px; border-radius: 8px; margin: 18px 0; font-size: 13px;">
          <div><strong>Thời gian thực hiện:</strong> ${escapeHtml(timeText)}</div>
          <div><strong>Tài khoản:</strong> ${safeEmail}</div>
        </div>
        <p style="font-size: 13px; color: #64748b;">
          Nếu bạn <strong>không</strong> thực hiện thay đổi này, vui lòng liên hệ ngay Hotline CSKH <strong>1900 8888</strong> hoặc email <strong>support@perysport.vn</strong> để được hỗ trợ khóa và khôi phục tài khoản kịp thời.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 22px 0;" />
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">Trân trọng,<br /><strong style="color: #10243A;">PERY SPORT - Giày Thể Thao Nam Chính Hãng</strong></p>
      </div>
    </div>
  `;

  return sendEmail({ to, subject, html, text });
}

export async function sendOrderConfirmationEmail({ order }) {
  if (!order?.customerEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT' };
  }

  const timeText = formatVnDateTime(order.createdAt || new Date());
  const paymentLabel =
    order.paymentMethod === 'VNPAY'
      ? order.paymentStatus === 'paid'
        ? 'Thanh toán qua VNPay (Đã thanh toán)'
        : 'Thanh toán qua VNPay'
      : 'Thanh toán khi nhận hàng (COD)';

  const itemsRowsHtml = (order.items || [])
    .map(
      (item) => `
        <tr>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0;">
            <div style="font-weight: 700; color: #10243A;">${escapeHtml(item.productName)}</div>
            <div style="font-size: 12px; color: #64748b;">Màu: ${escapeHtml(item.color)} | Size: ${escapeHtml(item.size)}</div>
          </td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: center; font-weight: 600;">x${item.quantity}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 700; color: #10243A;">${escapeHtml(formatVND(item.totalPrice))}</td>
        </tr>
      `
    )
    .join('');

  const itemsPlain = (order.items || [])
    .map((item) => `- ${item.productName} (${item.color} / Size ${item.size}) x${item.quantity}: ${formatVND(item.totalPrice)}`)
    .join('\n');

  const subject = `[PERY SPORT] Xác nhận đặt hàng thành công #${order.orderCode}`;
  const text = `Xin chào ${order.customerName},\n\nCảm ơn bạn đã đặt hàng tại PERY SPORT!\nMã đơn hàng: ${order.orderCode}\nThời gian đặt: ${timeText}\nPhương thức thanh toán: ${paymentLabel}\nĐịa chỉ giao hàng: ${order.shippingAddress}\n\nSản phẩm:\n${itemsPlain}\n\nTổng thanh toán: ${formatVND(order.totalAmount)}\n\nHotline hỗ trợ: 1900 8888\nTrân trọng,\nPERY SPORT`;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 640px; margin: 0 auto; background: #f8fafc; padding: 24px;">
      <div style="background: #10243A; color: #ffffff; padding: 24px 28px; border-radius: 16px 16px 0 0;">
        <div style="font-size: 11px; letter-spacing: 2px; color: #F97316; font-weight: 700; text-transform: uppercase;">PERY SPORT ORDER</div>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 800;">Đặt Hàng Thành Công!</h1>
        <p style="margin: 6px 0 0; font-size: 13px; color: #cbd5e1;">Mã đơn hàng: <strong style="color: #F97316;">${escapeHtml(order.orderCode)}</strong></p>
      </div>

      <div style="background: #ffffff; padding: 28px; border-radius: 0 0 16px 16px; border: 1px solid #e2e8f0; border-top: none; color: #334155; font-size: 14px; line-height: 1.6;">
        <p style="margin-top: 0;">Xin chào <strong>${escapeHtml(order.customerName)}</strong>,</p>
        <p>Đơn hàng của bạn đã được hệ thống <strong>PERY SPORT</strong> tiếp nhận thành công. Dưới đây là thông tin chi tiết đơn hàng:</p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; margin: 18px 0; font-size: 13px;">
          <div><strong>Người nhận:</strong> ${escapeHtml(order.customerName)} — ${escapeHtml(order.customerPhone)}</div>
          <div><strong>Địa chỉ giao hàng:</strong> ${escapeHtml(order.shippingAddress)}</div>
          <div><strong>Thanh toán:</strong> ${escapeHtml(paymentLabel)}</div>
          <div><strong>Thời gian đặt:</strong> ${escapeHtml(timeText)}</div>
          ${order.note ? `<div><strong>Ghi chú:</strong> ${escapeHtml(order.note)}</div>` : ''}
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
          <thead>
            <tr style="background: #f1f5f9; color: #475569; text-transform: uppercase; font-size: 11px;">
              <th style="padding: 10px 8px; text-align: left;">Sản phẩm</th>
              <th style="padding: 10px 8px; text-align: center;">SL</th>
              <th style="padding: 10px 8px; text-align: right;">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRowsHtml}
          </tbody>
        </table>

        <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 12px; padding: 14px 16px; font-size: 13px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>Tạm tính:</span>
            <strong>${escapeHtml(formatVND(order.subtotal))}</strong>
          </div>
          ${
            order.discountAmount > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 4px; color: #F97316;">
                  <span>Khuyến mãi giảm:</span>
                  <strong>-${escapeHtml(formatVND(order.discountAmount))}</strong>
                </div>`
              : ''
          }
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Phí vận chuyển:</span>
            <strong style="color: #059669;">Miễn phí</strong>
          </div>
          <div style="display: flex; justify-content: space-between; border-top: 1px solid #fdba74; padding-top: 8px; font-size: 16px; color: #10243A;">
            <strong>Tổng thanh toán:</strong>
            <strong style="color: #F97316;">${escapeHtml(formatVND(order.totalAmount))}</strong>
          </div>
        </div>

        <p style="font-size: 13px; color: #64748b; margin-top: 18px;">
          Cảm ơn bạn đã tin tưởng mua sắm tại PERY SPORT. Nếu cần hỗ trợ thêm, vui lòng gọi <strong>1900 8888</strong>.
        </p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">Trân trọng,<br /><strong style="color: #10243A;">PERY SPORT - Giày Thể Thao Nam Chính Hãng</strong></p>
      </div>
    </div>
  `;

  return sendEmail({ to: order.customerEmail, subject, html, text });
}
