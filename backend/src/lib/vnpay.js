import { VNPay, dateFormat, ignoreLogger } from 'vnpay';

const DEFAULT_PAYMENT_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

export function getVnpayConfig() {
  const tmnCode = process.env.VNPAY_TMN_CODE;
  const hashSecret = process.env.VNPAY_HASH_SECRET;

  if (
    !tmnCode
    || !hashSecret
    || tmnCode === '...'
    || hashSecret === '...'
  ) {
    throw new Error('VNPAY_TMN_CODE và VNPAY_HASH_SECRET chưa được cấu hình');
  }
  if (!process.env.VNPAY_RETURN_URL) {
    throw new Error('VNPAY_RETURN_URL chưa được cấu hình');
  }

  return {
    tmnCode,
    hashSecret,
    paymentUrl: process.env.VNPAY_PAYMENT_URL || DEFAULT_PAYMENT_URL,
    returnUrl: process.env.VNPAY_RETURN_URL,
  };
}

function createVnpayClient() {
  const config = getVnpayConfig();
  const paymentEndpoint = new URL(config.paymentUrl);

  return new VNPay({
    tmnCode: config.tmnCode,
    secureSecret: config.hashSecret,
    vnpayHost: paymentEndpoint.origin,
    testMode: paymentEndpoint.hostname === 'sandbox.vnpayment.vn',
    hashAlgorithm: 'SHA512',
    enableLog: false,
    loggerFn: ignoreLogger,
    endpoints: {
      paymentEndpoint: paymentEndpoint.pathname.replace(/^\//, ''),
    },
  });
}

export function createVnpayPaymentUrl({ order, txnRef, clientIp, bankCode }) {
  const config = getVnpayConfig();
  const now = new Date();
  const resolvedBankCode = bankCode ?? (process.env.VNPAY_BANK_CODE || 'VNPAYEWALLET');

  const payload = {
    vnp_Amount: order.totalAmount,
    vnp_IpAddr: clientIp || '127.0.0.1',
    vnp_ReturnUrl: config.returnUrl,
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: `Thanh toan don hang ${order.orderCode}`,
    vnp_CreateDate: dateFormat(now),
    vnp_ExpireDate: dateFormat(new Date(now.getTime() + 15 * 60 * 1000)),
  };

  if (resolvedBankCode) {
    payload.vnp_BankCode = resolvedBankCode;
  }

  return createVnpayClient().buildPaymentUrl(payload);
}

export function verifyVnpayParams(params) {
  return createVnpayClient().verifyReturnUrl(params).isVerified;
}

export function getClientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim()
    || req.headers.get('x-real-ip')
    || '127.0.0.1';
}
