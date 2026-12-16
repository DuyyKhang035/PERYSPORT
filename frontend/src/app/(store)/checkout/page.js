'use client';

import React, { useState, useEffect, useMemo, useSyncExternalStore, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/store/layout/Header';
import Footer from '@/components/store/layout/Footer';
import CartDrawer from '@/components/store/cart/CartDrawer';
import { useCart } from '@/lib/cart-context';
import { formatVND } from '@/lib/utils';
import { ShieldCheck, Truck, CreditCard, AlertCircle, ArrowLeft, CheckCircle2, MapPin, Plus, Edit2 } from 'lucide-react';
import DiaChiShopeeModal from '@/components/store/ShopeeAddressModal';

const subscribeBuyNow = () => () => {};
const getBuyNowSnapshot = () => {
  try {
    return sessionStorage.getItem('pery_buy_now_items') || '';
  } catch {
    return '';
  }
};
const getBuyNowServerSnapshot = () => null;

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isBuyNowMode = searchParams.get('mode') === 'buy-now';
  const { cartItems, clearCart } = useCart();

  const rawBuyNow = useSyncExternalStore(
    subscribeBuyNow,
    getBuyNowSnapshot,
    getBuyNowServerSnapshot
  );
  const buyNowLoaded = rawBuyNow !== null;
  const buyNowItems = useMemo(() => {
    if (!rawBuyNow) return [];
    try {
      const parsed = JSON.parse(rawBuyNow);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [rawBuyNow]);

  const checkoutItems = isBuyNowMode ? buyNowItems : cartItems;

  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    shippingAddress: '',
    note: '',
    paymentMethod: 'COD',
  });

  const [validatedData, setValidatedData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Shopee-style Address states
  const [currentUser, setCurrentUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);

  // Địa chỉ đang được chọn hiện tại
  const currentAddress = addresses.find((a) => (a._id || a.id) === selectedAddressId) || addresses[0] || (formData.shippingAddress ? {
    fullName: formData.customerName,
    phone: formData.customerPhone,
    fullAddress: formData.shippingAddress,
    isDefault: true,
    label: 'Nhà riêng',
  } : null);

  // Chọn địa chỉ
  const handleSelectAddress = (addr) => {
    setSelectedAddressId(addr._id || addr.id);
    setFormData((prev) => ({
      ...prev,
      customerName: addr.fullName,
      customerPhone: addr.phone,
      shippingAddress: addr.fullAddress,
    }));
  };

  // Lưu danh sách địa chỉ (đồng bộ MongoDB + localStorage)
  const handleSaveAddresses = async (newList) => {
    setAddresses(newList);
    try {
      localStorage.setItem('pery_saved_addresses', JSON.stringify(newList));
    } catch (e) {
      // ignore
    }

    const defaultAddr = newList.find((a) => a.isDefault) || newList[0];
    if (defaultAddr) {
      handleSelectAddress(defaultAddr);
    }

    try {
      await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addresses: newList }),
      });
    } catch (err) {
      console.error('Lỗi khi đồng bộ địa chỉ với server:', err);
    }
  };

  // Prefill user data & load addresses on mount
  useEffect(() => {
    async function loadUserInfo() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.success && data.user) {
          setCurrentUser(data.user);

          let addrList = Array.isArray(data.user.addresses) ? data.user.addresses : [];

          // Lấy thêm từ localStorage nếu có
          if (addrList.length === 0) {
            try {
              const localSaved = localStorage.getItem('pery_saved_addresses');
              if (localSaved) {
                addrList = JSON.parse(localSaved);
              }
            } catch (e) {
              // ignore
            }
          }

          // Fallback: nếu chưa có danh sách nhưng có trường address mặc định
          if (addrList.length === 0 && data.user.address) {
            addrList = [{
              _id: 'default_addr',
              id: 'default_addr',
              fullName: data.user.fullName || '',
              phone: data.user.phone || '',
              detail: data.user.address,
              fullAddress: data.user.address,
              label: 'Nhà riêng',
              isDefault: true,
            }];
          }

          setAddresses(addrList);

          const defaultAddr = addrList.find((a) => a.isDefault) || addrList[0];
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr._id || defaultAddr.id);
            setFormData((prev) => ({
              ...prev,
              customerName: defaultAddr.fullName || prev.customerName,
              customerPhone: defaultAddr.phone || prev.customerPhone,
              shippingAddress: defaultAddr.fullAddress || prev.shippingAddress,
              customerEmail: data.user.email || prev.customerEmail,
            }));
          } else {
            setFormData((prev) => ({
              ...prev,
              customerName: data.user.fullName || prev.customerName,
              customerPhone: data.user.phone || prev.customerPhone,
              shippingAddress: data.user.address || prev.shippingAddress,
              customerEmail: data.user.email || prev.customerEmail,
            }));
          }
        }
      } catch (err) {
        console.error('Error loading user info:', err);
      }
    }
    loadUserInfo();
  }, []);

  // Validate checkout items with server on load
  useEffect(() => {
    let isCancelled = false;

    async function validateCart() {
      if (isBuyNowMode && !buyNowLoaded) {
        return;
      }
      if (checkoutItems.length === 0) {
        if (!isCancelled) setLoading(false);
        return;
      }
      if (!isCancelled) {
        setLoading(true);
        setError('');
      }
      try {
        const res = await fetch('/api/checkout/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: checkoutItems }),
        });
        const data = await res.json();

        if (!isCancelled) {
          if (data.success) {
            setValidatedData(data.data);
          } else {
            setError(data.message);
          }
        }
      } catch {
        if (!isCancelled) setError('Lỗi kết nối máy chủ khi xác thực đơn hàng');
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    validateCart();
    return () => {
      isCancelled = true;
    };
  }, [checkoutItems, isBuyNowMode, buyNowLoaded]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (checkoutItems.length === 0) return;

    if (!formData.customerName || !formData.customerPhone || !formData.customerEmail || !formData.shippingAddress) {
      setError('Vui lòng điền đầy đủ các thông tin bắt buộc (*)');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          items: checkoutItems,
        }),
      });

      const data = await res.json();

      if (data.success && data.data) {
        if (data.data.paymentMethod === 'VNPAY' && data.data.paymentUrl) {
          try {
            sessionStorage.setItem('pery_vnpay_checkout_mode', isBuyNowMode ? 'buy-now' : 'cart');
          } catch {
            // ignore
          }
          window.location.assign(data.data.paymentUrl);
          return;
        }

        if (isBuyNowMode) {
          try {
            sessionStorage.removeItem('pery_buy_now_items');
          } catch {
            // ignore
          }
        } else {
          clearCart();
        }
        window.dispatchEvent(new Event('pery-notifications-updated'));
        router.push(`/order-success?orderCode=${data.data.orderCode}&phone=${encodeURIComponent(formData.customerPhone)}`);
      } else {
        setError(data.message || 'Lỗi khi đặt hàng');
      }
    } catch {
      setError('Lỗi máy chủ khi tạo đơn hàng');
    } finally {
      setSubmitting(false);
    }
  };

  if (isBuyNowMode && !buyNowLoaded) {
    return (
      <div className="min-h-screen bg-white flex flex-col font-sans">
        <Header />
        <div className="max-w-md mx-auto py-20 text-center px-4 text-xs font-semibold text-slate-500">
          Đang tải thông tin sản phẩm thanh toán...
        </div>
        <Footer />
      </div>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <div className="min-h-screen bg-white flex flex-col font-sans">
        <Header />
        <div className="max-w-md mx-auto py-20 text-center px-4">
          <AlertCircle className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800 mb-2">
            {isBuyNowMode ? 'Chưa có sản phẩm mua ngay' : 'Giỏ hàng của bạn đang trống'}
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            {isBuyNowMode
              ? 'Vui lòng chọn sản phẩm cần mua trước khi thanh toán.'
              : 'Vui lòng thêm sản phẩm vào giỏ hàng trước khi thanh toán.'}
          </p>
          <button
            onClick={() => router.push('/products')}
            className="bg-[#10243A] text-white text-xs font-bold px-6 py-3 rounded-xl hover:bg-[#F97316] transition-colors"
          >
            Khám Phá Sản Phẩm
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <Header />
      <CartDrawer />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center gap-2 text-xs text-slate-400 mb-6">
          <button
            onClick={() =>
              isBuyNowMode && checkoutItems[0]?.slug
                ? router.push(`/products/${checkoutItems[0].slug}`)
                : router.push('/cart')
            }
            className="flex items-center gap-1 hover:text-slate-800 font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isBuyNowMode ? 'Quay lại sản phẩm' : 'Quay lại giỏ hàng'}
          </button>
        </div>

        <h1 className="text-2xl md:text-3xl font-black text-[#10243A] mb-8">Thanh Toán Đơn Hàng</h1>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Form Shipping Info - Phong cách Shopee */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Shopee-style Địa Chỉ Nhận Hàng Card */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden relative">
              {/* Viền sọc màu Shopee kinh điển */}
              <div 
                className="h-1.5 w-full"
                style={{
                  backgroundImage: 'repeating-linear-gradient(45deg, #F97316 0, #F97316 25px, #10243A 25px, #10243A 50px)'
                }}
              />

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-[#F97316] font-black text-base">
                    <MapPin className="w-5 h-5 shrink-0" />
                    <span>Địa Chỉ Nhận Hàng</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAddressModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F97316] hover:text-[#EA580C] bg-orange-50 hover:bg-orange-100 border border-orange-200 px-3.5 py-1.5 rounded-full transition-all cursor-pointer shadow-xs"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    {currentAddress ? 'Thay đổi' : 'Thêm địa chỉ'}
                  </button>
                </div>

                {currentAddress ? (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs bg-slate-50/70 p-4 rounded-2xl border border-slate-100">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-[#10243A] text-sm">
                          {formData.customerName || currentAddress.fullName}
                        </span>
                        <span className="text-slate-300 font-bold">|</span>
                        <span className="font-bold text-slate-700">
                          {formData.customerPhone || currentAddress.phone}
                        </span>
                      </div>
                      <p className="text-slate-600 text-xs leading-relaxed break-words font-medium">
                        {formData.shippingAddress || currentAddress.fullAddress}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsAddressModalOpen(true)}
                      className="text-xs font-bold text-[#F97316] hover:underline shrink-0 sm:pt-1 cursor-pointer"
                    >
                      Thiết lập lại
                    </button>
                  </div>
                ) : (
                  /* Nút Dấu cộng (+) to để thêm địa chỉ giao hàng chuẩn Shopee */
                  <div className="py-2">
                    <button
                      type="button"
                      onClick={() => setIsAddressModalOpen(true)}
                      className="w-full py-4 px-4 border-2 border-dashed border-[#F97316] hover:bg-orange-50/50 text-[#F97316] font-bold text-xs rounded-2xl flex items-center justify-center gap-2.5 transition-all cursor-pointer group shadow-xs hover:shadow"
                    >
                      <div className="w-6 h-6 rounded-full bg-[#F97316] text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Plus className="w-4 h-4 stroke-[3]" />
                      </div>
                      <span>+ Thêm Địa Chỉ Nhận Hàng Mới</span>
                    </button>
                  </div>
                )}

                {/* Email và Ghi chú đơn hàng */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Email nhận hóa đơn & cập nhật đơn <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="example@gmail.com"
                      value={formData.customerEmail}
                      onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#F97316] focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Ghi Chú Đơn Hàng (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      placeholder="Giao giờ hành chính, gọi trước khi giao..."
                      value={formData.note}
                      onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#F97316] focus:bg-white transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 space-y-4">
              <h2 className="text-base font-black text-[#10243A] pb-3 border-b border-slate-200 flex items-center gap-2">
                2. Phương Thức Thanh Toán
              </h2>

              <div className="space-y-3">
                <label className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                  formData.paymentMethod === 'COD' ? 'border-[#F97316] bg-orange-50/50 shadow-xs' : 'border-slate-200 bg-white'
                }`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={formData.paymentMethod === 'COD'}
                    onChange={() => setFormData({ ...formData, paymentMethod: 'COD' })}
                    className="mt-1 accent-[#F97316]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#10243A] block">
                      Thanh toán khi nhận hàng (COD)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Thanh toán trực tiếp bằng tiền mặt cho shipper khi nhận và kiểm tra giày.
                    </span>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${
                  formData.paymentMethod === 'VNPAY' ? 'border-[#F97316] bg-orange-50/50 shadow-xs' : 'border-slate-200 bg-white'
                }`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="VNPAY"
                    checked={formData.paymentMethod === 'VNPAY'}
                    onChange={() => setFormData({ ...formData, paymentMethod: 'VNPAY' })}
                    className="mt-1 accent-[#F97316]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#10243A] block">
                      Thanh toán qua VNPay
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Thanh toán an toàn qua thẻ ATM, tài khoản ngân hàng hoặc mã VNPAY-QR.
                    </span>
                  </div>
                </label>
              </div>
            </div>

          </div>

          {/* Order Summary & Confirm Action */}
          <div className="lg:col-span-5">
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 sticky top-28 space-y-6">
              <h2 className="text-base font-black text-[#10243A] pb-3 border-b border-slate-200">
                Sản Phẩm Đặt Mua
              </h2>

              <div className="max-h-60 overflow-y-auto space-y-3 pr-1">
                {checkoutItems.map((item) => (
                  <div key={item.sku} className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-100">
                    <img src={item.image} alt={item.productName} className="w-14 h-14 object-cover rounded-lg border border-slate-200 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-[#10243A] truncate">{item.productName}</h4>
                      <p className="text-[10px] text-slate-500">Màu: {item.color} | Size: {item.size} x{item.quantity}</p>
                    </div>
                    <span className="text-xs font-extrabold text-[#10243A] shrink-0">
                      {formatVND(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {validatedData && (
                <div className="space-y-2.5 pt-4 border-t border-slate-200 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Tạm tính giá gốc:</span>
                    <span>{formatVND(validatedData.subtotal)}</span>
                  </div>
                  {validatedData.discountAmount > 0 && (
                    <div className="flex justify-between text-[#F97316] font-semibold">
                      <span>Khuyến mãi giảm:</span>
                      <span>-{formatVND(validatedData.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Phí vận chuyển:</span>
                    <span className="text-emerald-600 font-bold">MIỄN PHÍ</span>
                  </div>
                  <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
                    <span className="text-sm font-bold text-[#10243A]">Tổng thanh toán:</span>
                    <span className="text-xl font-black text-[#F97316]">
                      {formatVND(validatedData.totalAmount)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || loading}
                className="w-full py-4 bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-extrabold uppercase tracking-wider rounded-xl shadow-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting
                  ? 'Đang Xử Lý Đơn Hàng...'
                  : formData.paymentMethod === 'VNPAY'
                    ? 'Tiếp Tục Thanh Toán VNPay'
                    : 'Xác Nhận Đặt Hàng Ngay'}
              </button>

              <div className="pt-2 text-[11px] text-slate-400 space-y-1.5 text-center">
                <p className="flex items-center justify-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Cam kết bảo mật thông tin khách hàng
                </p>
              </div>

            </div>
          </div>

        </form>
      </main>

      <Footer />

      {/* Modal Quản lý & Chọn Địa chỉ giao hàng kiểu Shopee */}
      <DiaChiShopeeModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        user={currentUser}
        addresses={addresses}
        selectedAddressId={selectedAddressId}
        onSelectAddress={handleSelectAddress}
        onSaveAddresses={handleSaveAddresses}
      />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex flex-col font-sans">
          <Header />
          <div className="flex-1 flex items-center justify-center py-20 text-xs font-semibold text-slate-500">
            Đang tải trang thanh toán...
          </div>
          <Footer />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
