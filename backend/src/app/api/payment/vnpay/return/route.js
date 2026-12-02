import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Order from '@/lib/models/Order';
import { verifyVnpayParams } from '@/lib/vnpay';
import { processVnpayResult } from '@/lib/process-vnpay-result';

export async function GET(req) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001';
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());

  const buildOrdersRedirect = ({ payment, orderCode } = {}) => {
    const destination = new URL('/account', appUrl);
    destination.searchParams.set('section', 'orders');
    if (orderCode) destination.searchParams.set('orderCode', orderCode);
    if (payment) destination.searchParams.set('payment', payment);
    return destination;
  };

  try {
    if (!verifyVnpayParams(params)) {
      return NextResponse.redirect(buildOrdersRedirect({ payment: 'invalid' }));
    }

    await connectToDatabase();
    const order = await Order.findOne({ vnpayTxnRef: params.vnp_TxnRef });
    if (!order) {
      return NextResponse.redirect(buildOrdersRedirect({ payment: 'not-found' }));
    }

    await processVnpayResult(order, params);
    return NextResponse.redirect(
      buildOrdersRedirect({ payment: order.paymentStatus, orderCode: order.orderCode })
    );
  } catch (error) {
    console.error('VNPay return error:', error);
    return NextResponse.redirect(buildOrdersRedirect({ payment: 'error' }));
  }
}
