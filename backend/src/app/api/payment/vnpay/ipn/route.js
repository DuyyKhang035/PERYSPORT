import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Order from '@/lib/models/Order';
import { verifyVnpayParams } from '@/lib/vnpay';
import { processVnpayResult } from '@/lib/process-vnpay-result';

export async function GET(req) {
  try {
    const params = Object.fromEntries(new URL(req.url).searchParams.entries());
    if (!verifyVnpayParams(params)) {
      return NextResponse.json({ RspCode: '97', Message: 'Invalid Checksum' });
    }

    await connectToDatabase();
    const order = await Order.findOne({ vnpayTxnRef: params.vnp_TxnRef });
    if (!order) {
      return NextResponse.json({ RspCode: '01', Message: 'Order not found' });
    }

    const result = await processVnpayResult(order, params);
    return NextResponse.json({ RspCode: result.code, Message: result.message });
  } catch (error) {
    console.error('VNPay IPN error:', error);
    return NextResponse.json({ RspCode: '99', Message: 'Unknown error' }, { status: 500 });
  }
}
