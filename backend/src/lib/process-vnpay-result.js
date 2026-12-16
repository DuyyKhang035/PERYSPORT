import Product from '@/lib/models/Product';
import User from '@/lib/models/User';
import Notification from '@/lib/models/Notification';
import { sendOrderConfirmationEmail } from '@/lib/mailer';

export async function processVnpayResult(order, params) {
  const expectedAmount = Math.round(order.totalAmount * 100);
  const amount = Number(params.vnp_Amount);

  if (params.vnp_TmnCode !== process.env.VNPAY_TMN_CODE) {
    return { ok: false, code: '11', message: 'TmnCode không hợp lệ' };
  }

  if (!Number.isSafeInteger(amount) || amount !== expectedAmount) {
    return { ok: false, code: '04', message: 'Số tiền không hợp lệ' };
  }

  if (order.paymentStatus === 'paid') {
    return { ok: true, code: '00', message: 'Confirm Success' };
  }

  if (order.paymentStatus === 'failed') {
    return { ok: true, code: '02', message: 'Order already updated' };
  }

  const isSuccess = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
  order.paymentResponseCode = params.vnp_ResponseCode || '';
  order.paymentTransactionId = params.vnp_TransactionNo || '';
  order.paymentBankCode = params.vnp_BankCode || '';

  if (isSuccess) {
    order.paymentStatus = 'paid';
    order.orderStatus = 'confirmed';
    order.paidAt = new Date();
    await order.save();

    const mailResult = await sendOrderConfirmationEmail({ order });
    const emailSent = Boolean(mailResult?.sent);

    try {
      const lowerEmail = String(order.customerEmail || '').trim().toLowerCase();
      const matchedUser = lowerEmail ? await User.findOne({ email: lowerEmail }).select('_id').lean() : null;
      const totalQty = (order.items || []).reduce((sum, it) => sum + (it.quantity || 0), 0);
      const formattedTotal = new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
      }).format(order.totalAmount || 0);

      await Notification.create({
        user: matchedUser?._id || null,
        email: lowerEmail,
        type: 'order_success',
        title: `Thanh toán & đặt hàng thành công #${order.orderCode}`,
        message: `Đơn hàng VNPay gồm ${totalQty} sản phẩm (tổng ${formattedTotal}) đã thanh toán thành công.${emailSent ? ` Email xác nhận đã được gửi tới ${order.customerEmail}.` : ''}`,
        link: '/account?section=orders',
        meta: {
          orderCode: order.orderCode,
          totalAmount: order.totalAmount,
          totalQty,
          paymentMethod: 'VNPAY',
          shippingAddress: order.shippingAddress,
          customerEmail: order.customerEmail,
        },
        emailSent,
        isRead: false,
      });
    } catch (notifErr) {
      console.error('Create VNPay order notification error:', notifErr);
    }

    return { ok: true, code: '00', message: 'Confirm Success' };
  }

  order.paymentStatus = 'failed';
  order.orderStatus = 'cancelled';
  order.cancelReason = 'Thanh toán VNPay không thành công';
  order.cancelledAt = new Date();

  if (!order.stockRestored) {
    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.product, 'variants.sku': item.sku },
        {
          $inc: {
            'variants.$.stock': item.quantity,
            soldCount: -item.quantity,
          },
        }
      );
    }
    order.stockRestored = true;
  }

  await order.save();
  return { ok: true, code: '00', message: 'Confirm Success' };
}
