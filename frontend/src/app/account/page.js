'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  User, Mail, Phone, MapPin, Calendar, Edit3, Save, X,
  Lock, ShoppingBag, Store, LogOut, CheckCircle, AlertCircle, Loader2, Shield, Star, XCircle, CreditCard,
} from 'lucide-react';
import { ORDER_STATUSES, normalizeOrderStatus, getOrderStatus } from '@/lib/order-status';
import { useCart } from '@/lib/cart-context';

const GENDER_LABEL = { male: 'Nam', female: 'Nữ', other: 'Khác', '': 'Chưa cập nhật' };
const ORDER_STATUS = { all: 'Tất cả', ...Object.fromEntries(ORDER_STATUSES.map(({ key, label }) => [key, label])) };
const ORDER_TABS = ['all', ...ORDER_STATUSES.map(({ key }) => key)];
const ROLE_LABEL = { user: 'Khách hàng', admin: 'Quản trị viên' };

function Avatar({ name, avatar, size = 96 }) {
  const initials = name ? name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() : '?';
  if (avatar) {
    return <img src={avatar} alt={name} className="rounded-full object-cover border-2 border-[#10243A]/15" style={{ width: size, height: size }} />;
  }
  return (
    <div
      className="rounded-full flex items-center justify-center text-white font-black bg-[#10243A] shadow-md"
      style={{ width: size, height: size, fontSize: size / 3 }}
    >
      {initials}
    </div>
  );
}

function StarPicker({ value, onChange }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={`${n} sao`} className="cursor-pointer">
          <Star className="w-6 h-6" style={{ color: '#F97316', fill: n <= value ? '#F97316' : 'transparent' }} />
        </button>
      ))}
    </div>
  );
}

const formFromUser = (u) => ({
  fullName: u.fullName || '',
  phone: u.phone || '',
  address: u.address || '',
  dateOfBirth: u.dateOfBirth || '',
  gender: u.gender || '',
});

function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get('section');
  const paymentParam = searchParams.get('payment');
  const orderCodeParam = searchParams.get('orderCode');
  const shouldOpenOrders = sectionParam === 'orders' || Boolean(paymentParam);

  const { clearCart } = useCart();
  const clearCartRef = useRef(clearCart);
  const handledPaymentRef = useRef(false);

  useEffect(() => {
    clearCartRef.current = clearCart;
  }, [clearCart]);

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState(shouldOpenOrders ? 'orders' : 'info'); // info | orders | password
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, msg: '', type: 'success' });
  const [form, setForm] = useState(formFromUser({}));

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');

  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderTab, setOrderTab] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [reviewing, setReviewing] = useState(null); // { orderId, productId, productName }
  const [reviewForm, setReviewForm] = useState({ rating: 0, comment: '' });

  // State cho việc Hủy đơn hàng
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [selectedReasonTemplate, setSelectedReasonTemplate] = useState('Muốn thay đổi địa chỉ nhận hàng');
  const [cancelReason, setCancelReason] = useState('Muốn thay đổi địa chỉ nhận hàng');
  const [isCancelling, setIsCancelling] = useState(false);

  const handleOpenCancelModal = (order) => {
    setCancellingOrder(order);
    setSelectedReasonTemplate('Muốn thay đổi địa chỉ nhận hàng');
    setCancelReason('Muốn thay đổi địa chỉ nhận hàng');
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder || !cancelReason.trim()) {
      showToast('Vui lòng nhập lý do hủy đơn hàng', 'error');
      return;
    }

    setIsCancelling(true);
    try {
      const res = await fetch('/api/auth/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: cancellingOrder._id,
          reason: cancelReason.trim(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast('Hủy đơn hàng thành công! Đã chuyển sang mục Đã Hủy.');
        setOrders((prev) =>
          prev.map((ord) =>
            ord._id === cancellingOrder._id
              ? { ...ord, orderStatus: 'cancelled', cancelReason: cancelReason.trim() }
              : ord
          )
        );
        setCancellingOrder(null);
        setCancelReason('');
        setOrderTab('cancelled');
      } else {
        showToast(data.message || 'Hủy đơn hàng thất bại', 'error');
      }
    } catch {
      showToast('Lỗi kết nối khi hủy đơn hàng', 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ show: true, msg, type });
    setTimeout(() => setToast({ show: false, msg: '', type: 'success' }), 3000);
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const [oRes, rRes] = await Promise.all([fetch('/api/auth/orders'), fetch('/api/auth/reviews')]);
      const oData = await oRes.json();
      const rData = await rRes.json();
      if (oData.success) setOrders(oData.data);
      else if (oRes.status === 401 || oRes.status === 403) router.push('/login');
      else showToast(oData.message || 'Không tải được đơn hàng', 'error');
      if (rData.success) setReviews(rData.data);
    } catch {
      showToast('Lỗi kết nối', 'error');
    } finally {
      setOrdersLoading(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setUser(data.user);
          setForm(formFromUser(data.user));
          if (shouldOpenOrders) {
            setSection('orders');
            loadOrders();
          }
          if (paymentParam && !handledPaymentRef.current) {
            handledPaymentRef.current = true;
            if (paymentParam === 'paid') {
              let vnpayMode = 'cart';
              try {
                vnpayMode = sessionStorage.getItem('pery_vnpay_checkout_mode') || 'cart';
                sessionStorage.removeItem('pery_vnpay_checkout_mode');
                if (vnpayMode === 'buy-now') {
                  sessionStorage.removeItem('pery_buy_now_items');
                }
              } catch {
                // ignore
              }
              if (vnpayMode !== 'buy-now') {
                clearCartRef.current();
              }
              window.dispatchEvent(new Event('pery-notifications-updated'));
              showToast(`Thanh toán VNPay thành công! Đơn hàng ${orderCodeParam || ''} đã được xác nhận.`);
            } else if (paymentParam === 'failed') {
              showToast(`Bạn đã hủy thanh toán VNPay. Đơn hàng ${orderCodeParam || ''} đã được hủy.`, 'error');
            } else {
              showToast('Không thể xác nhận giao dịch thanh toán VNPay.', 'error');
            }
            window.history.replaceState(null, '', '/account?section=orders');
          }
        } else {
          const loginTarget = shouldOpenOrders
            ? `/login?redirect=${encodeURIComponent('/account?section=orders')}`
            : '/login';
          router.push(loginTarget);
        }
      })
      .catch(() => router.push('/login'))
      .finally(() => setLoading(false));
  }, [router, shouldOpenOrders, paymentParam, orderCodeParam, loadOrders, showToast]);

  const openSection = (name) => {
    setSection(name);
    if (name === 'orders') loadOrders();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setEditing(false);
        showToast('Cập nhật thành công!');
      } else {
        showToast(data.message || 'Cập nhật thất bại', 'error');
      }
    } catch {
      showToast('Lỗi kết nối', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    setPwError('');
    if (!pwForm.currentPassword || !pwForm.newPassword) {
      setPwError('Vui lòng điền đầy đủ thông tin');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('Mật khẩu mới không khớp');
      return;
    }
    if (pwForm.newPassword.length < 6) {
      setPwError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
      });
      const data = await res.json();
      if (data.success) {
        setSection('info');
        setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        window.dispatchEvent(new Event('pery-notifications-updated'));
        showToast(data.message || 'Đổi mật khẩu thành công!');
      } else {
        setPwError(data.message || 'Đổi mật khẩu thất bại');
      }
    } catch {
      setPwError('Lỗi kết nối');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async () => {
    if (!reviewForm.rating) {
      showToast('Vui lòng chọn số sao', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: reviewing.orderId, productId: reviewing.productId, ...reviewForm }),
      });
      const data = await res.json();
      if (data.success) {
        setReviews((prev) => [...prev, data.data]);
        setReviewing(null);
        setReviewForm({ rating: 0, comment: '' });
        showToast(data.message || 'Đã gửi đánh giá');
      } else {
        showToast(data.message || 'Gửi đánh giá thất bại', 'error');
      }
    } catch {
      showToast('Lỗi kết nối', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  const isReviewed = (orderId, productId) =>
    reviews.some((r) => String(r.order) === String(orderId) && String(r.product) === String(productId));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <Loader2 className="w-8 h-8 animate-spin text-[#10243A]" />
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { key: 'info', label: 'Cập nhật thông tin', icon: Edit3 },
    { key: 'orders', label: 'Đơn hàng', icon: ShoppingBag },
    { key: 'password', label: 'Đổi mật khẩu', icon: Lock },
  ];
  const visibleOrders = orders.filter((o) => {
    const matchStatus = orderTab === 'all' ? true : normalizeOrderStatus(o.orderStatus) === orderTab;
    const matchPayment =
      paymentFilter === 'all'
        ? true
        : paymentFilter === 'paid'
        ? o.paymentStatus === 'paid'
        : o.paymentStatus !== 'paid';
    return matchStatus && matchPayment;
  });

  return (
    <div className="min-h-screen font-sans bg-[#F5F7FA] text-slate-900">
      {toast.show && (
        <div
          className={`fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl shadow-2xl text-sm font-semibold text-white ${
            toast.type === 'success' ? 'bg-emerald-600' : 'bg-red-500'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <header className="bg-[#10243A] border-b border-slate-800 shadow-xs sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-2 h-6 rounded-full bg-[#F97316]" />
            <h1 className="text-white text-base font-black tracking-tight">PERY SPORT · Trang cá nhân</h1>
          </div>
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-1.5 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white transition-colors shadow-sm cursor-pointer"
          >
            <Store className="w-4 h-4" /> Vào cửa hàng
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6">
        {/* Sidebar */}
        <aside className="bg-white border border-slate-200/80 rounded-2xl p-5 h-fit shadow-xs">
          <div className="flex flex-col items-center text-center pb-5 mb-5 border-b border-slate-100">
            <Avatar name={user.fullName || user.email} avatar={user.avatar} size={80} />
            <p className="text-[#10243A] font-black mt-3 text-base">{user.fullName || 'Chưa cập nhật tên'}</p>
            <p className="text-xs text-slate-500 mt-0.5 break-all">{user.email}</p>
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full mt-2.5 bg-orange-50 text-[#F97316] border border-orange-200/70">
              <Shield className="w-3 h-3" /> {ROLE_LABEL[user.role] || 'Khách hàng'}
            </span>
          </div>

          <nav className="space-y-1.5">
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => openSection(key)}
                className={`w-full flex items-center gap-2.5 text-xs font-bold px-3.5 py-3 rounded-xl text-left transition-all cursor-pointer ${
                  section === key
                    ? 'bg-[#10243A] text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#10243A]'
                }`}
              >
                <Icon className={`w-4 h-4 ${section === key ? 'text-[#F97316]' : 'text-slate-400'}`} /> {label}
              </button>
            ))}
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 text-xs font-bold px-3.5 py-3 rounded-xl text-left bg-red-50/70 text-red-600 hover:bg-red-100 transition-all cursor-pointer mt-2"
            >
              <LogOut className="w-4 h-4" /> Đăng xuất
            </button>
          </nav>
        </aside>

        {/* Content */}
        <main className="min-w-0">
          {section === 'info' && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
              <div className="pb-4 mb-5 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-[#10243A] font-black text-base">Thông tin cá nhân</h2>
              </div>
              {!editing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  {[
                    { icon: Mail, label: 'Email', value: user.email },
                    { icon: Phone, label: 'Số điện thoại', value: user.phone || 'Chưa cập nhật' },
                    { icon: MapPin, label: 'Địa chỉ giao hàng', value: user.address || 'Chưa cập nhật' },
                    { icon: Calendar, label: 'Ngày sinh', value: user.dateOfBirth || 'Chưa cập nhật' },
                    { icon: User, label: 'Giới tính', value: GENDER_LABEL[user.gender] || 'Chưa cập nhật' },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F5F7FA] border border-slate-200/60">
                      <div className="w-9 h-9 rounded-xl bg-[#10243A]/10 text-[#10243A] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#F97316]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                        <p className="text-sm text-[#10243A] mt-0.5 font-semibold break-words">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  {[
                    { field: 'fullName', label: 'Họ và tên', type: 'text', placeholder: 'Nhập họ và tên...' },
                    { field: 'phone', label: 'Số điện thoại', type: 'tel', placeholder: 'Nhập số điện thoại...' },
                    { field: 'address', label: 'Địa chỉ giao hàng', type: 'text', placeholder: 'Nhập địa chỉ...' },
                    { field: 'dateOfBirth', label: 'Ngày sinh', type: 'date', placeholder: '' },
                  ].map(({ field, label, type, placeholder }) => (
                    <div key={field}>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">{label}</label>
                      <input
                        type={type}
                        value={form[field]}
                        onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                        placeholder={placeholder}
                        className="w-full text-sm text-[#10243A] bg-[#F5F7FA] border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">Giới tính</label>
                    <select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                      className="w-full text-sm text-[#10243A] bg-[#F5F7FA] border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
                    >
                      <option value="">Chọn giới tính</option>
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                      <option value="other">Khác</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 flex-wrap">
                {!editing ? (
                  <button
                    onClick={() => setEditing(true)}
                    className="flex items-center gap-1.5 text-xs font-extrabold px-5 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#F97316] text-white transition-colors shadow-xs cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Chỉnh sửa thông tin
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="flex items-center gap-1.5 text-xs font-extrabold px-5 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#F97316] text-white disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Lưu thay đổi
                    </button>
                    <button
                      onClick={() => { setForm(formFromUser(user)); setEditing(false); }}
                      className="flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Hủy
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {section === 'password' && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 max-w-md shadow-xs">
              <h2 className="text-[#10243A] font-black text-base mb-5 pb-3 border-b border-slate-100 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#F97316]" /> Đổi mật khẩu
              </h2>
              {pwError && (
                <div className="mb-4 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 px-3.5 py-2.5 rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {pwError}
                </div>
              )}
              <div className="space-y-3.5 mb-5">
                {[
                  { key: 'currentPassword', label: 'Mật khẩu hiện tại', placeholder: '••••••••' },
                  { key: 'newPassword', label: 'Mật khẩu mới', placeholder: 'Tối thiểu 6 ký tự' },
                  { key: 'confirmPassword', label: 'Xác nhận mật khẩu mới', placeholder: '••••••••' },
                ].map(({ key, label, placeholder }) => (
                  <div key={key}>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 block">{label}</label>
                    <input
                      type="password"
                      value={pwForm[key]}
                      onChange={(e) => setPwForm({ ...pwForm, [key]: e.target.value })}
                      placeholder={placeholder}
                      className="w-full text-sm text-[#10243A] bg-[#F5F7FA] border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-2.5">
                <button
                  onClick={handlePasswordChange}
                  disabled={saving}
                  className="flex items-center gap-1.5 text-xs font-extrabold px-5 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#F97316] text-white disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Lưu mật khẩu
                </button>
                <button
                  onClick={() => { setSection('info'); setPwError(''); }}
                  className="text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </div>
          )}

          {section === 'orders' && (
            <div className="space-y-4">
              {/* Box Trạng Thái Đơn Hàng */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-3 flex gap-2 overflow-x-auto shadow-xs">
                {ORDER_TABS.map((t) => (
                  <button
                    key={t}
                    onClick={() => { setOrderTab(t); setReviewing(null); }}
                    className={`shrink-0 text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer ${
                      orderTab === t
                        ? 'bg-[#10243A] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#10243A]'
                    }`}
                  >
                    {ORDER_STATUS[t]}
                  </button>
                ))}
              </div>

              {/* Box Trạng Thái Thanh Toán */}
              <div className="bg-white border border-slate-200/80 rounded-2xl p-3 flex items-center gap-2 overflow-x-auto shadow-xs">
                <span className="text-xs font-bold shrink-0 px-2 flex items-center gap-1.5 text-slate-500">
                  <CreditCard className="w-3.5 h-3.5 text-[#F97316]" />
                  Trạng thái thanh toán:
                </span>
                {[
                  { key: 'all', label: 'Tất cả' },
                  { key: 'unpaid', label: 'Chưa thanh toán' },
                  { key: 'paid', label: 'Đã thanh toán' },
                ].map((pt) => (
                  <button
                    key={pt.key}
                    onClick={() => setPaymentFilter(pt.key)}
                    className={`shrink-0 text-xs font-bold px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                      paymentFilter === pt.key
                        ? pt.key === 'paid'
                          ? 'bg-emerald-600 text-white'
                          : pt.key === 'unpaid'
                          ? 'bg-red-600 text-white'
                          : 'bg-[#F97316] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                {ordersLoading ? (
                  <div className="py-8 flex justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#10243A]" />
                  </div>
                ) : visibleOrders.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">Không có đơn hàng nào.</p>
                ) : (
                  <div className="space-y-3.5">
                    {visibleOrders.map((o) => (
                      <div key={o._id} className="rounded-2xl p-4 bg-[#F5F7FA] border border-slate-200/80">
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div>
                            <p className="text-sm text-[#10243A] font-black font-mono">{o.orderCode}</p>
                            <p className="text-[11px] text-slate-500">
                              {new Date(o.createdAt).toLocaleDateString('vi-VN')}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-black text-[#F97316]">
                              {Number(o.totalAmount).toLocaleString('vi-VN')}đ
                            </p>
                            <div className="flex items-center justify-end gap-1.5 mt-1.5 flex-wrap">
                              {/* Trạng thái đơn hàng (Đồng bộ với Admin) */}
                              {(() => {
                                const st = getOrderStatus(o.orderStatus);
                                if (!st) return null;
                                return (
                                  <span className={`${st.badgeClass} text-[10px] font-bold px-2 py-0.5 rounded-md`}>
                                    {st.label}
                                  </span>
                                );
                              })()}
                              {o.paymentMethod && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700">
                                  {o.paymentMethod === 'VNPAY'
                                    ? 'VNPay'
                                    : o.paymentMethod === 'BANK_TRANSFER'
                                      ? 'Chuyển khoản QR'
                                      : o.paymentMethod}
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  o.paymentStatus === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-red-50 text-red-600 border-red-200'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    o.paymentStatus === 'paid' ? 'bg-emerald-500' : 'bg-red-500'
                                  }`}
                                />
                                {o.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {o.items.map((it) => {
                            const done = isReviewed(o._id, it.product);
                            return (
                              <div key={`${it.product}-${it.sku}`} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200/70">
                                <div className="flex items-center gap-3 min-w-0">
                                  {it.image && (
                                    <img
                                      src={it.image}
                                      alt={it.productName}
                                      className="w-12 h-12 object-contain bg-[#F5F7FA] rounded-lg border border-slate-200 shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs text-[#10243A] font-bold truncate">
                                      {it.productName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Màu: <span className="text-[#10243A] font-semibold">{it.color}</span> · Size: <span className="text-[#10243A] font-semibold">{it.size}</span> · SL: <span className="text-[#10243A] font-bold">x{it.quantity}</span>
                                    </p>
                                  </div>
                                </div>
                                {o.orderStatus === 'completed' && (
                                  done ? (
                                    <span className="text-[11px] font-bold shrink-0 text-emerald-600">Đã đánh giá</span>
                                  ) : (
                                    <button
                                      onClick={() => {
                                        setReviewing({ orderId: o._id, productId: it.product, productName: it.productName });
                                        setReviewForm({ rating: 0, comment: '' });
                                      }}
                                      className="shrink-0 text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#10243A] hover:bg-[#F97316] text-white transition-colors cursor-pointer"
                                    >
                                      Đánh giá
                                    </button>
                                  )
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Hiển thị lý do hủy nếu đơn đã hủy */}
                        {o.orderStatus === 'cancelled' && o.cancelReason && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-start gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200/80 p-2.5 rounded-xl">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span><strong>Lý do hủy:</strong> {o.cancelReason}</span>
                          </div>
                        )}

                        {/* Nút Hủy Đơn Hàng đối với đơn hàng đang Chờ xác nhận */}
                        {normalizeOrderStatus(o.orderStatus) === 'pending' && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex justify-end">
                            <button
                              onClick={() => handleOpenCancelModal(o)}
                              className="text-xs font-bold px-3.5 py-1.5 rounded-xl border border-red-300 bg-white text-red-600 hover:bg-red-50 hover:border-red-500 transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Hủy Đơn Hàng
                            </button>
                          </div>
                        )}

                      </div>
                    ))}
                  </div>
                )}
              </div>

              {reviewing && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                  <h3 className="text-[#10243A] font-black text-sm mb-3">Đánh giá: {reviewing.productName}</h3>
                  <StarPicker value={reviewForm.rating} onChange={(rating) => setReviewForm({ ...reviewForm, rating })} />
                  <textarea
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                    maxLength={1000}
                    rows={4}
                    placeholder="Chia sẻ cảm nhận của bạn về sản phẩm..."
                    className="w-full mt-3 text-sm text-[#10243A] bg-[#F5F7FA] border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
                  />
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={handleReviewSubmit}
                      disabled={saving}
                      className="flex items-center gap-1.5 text-xs font-extrabold px-4 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#F97316] text-white disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Gửi đánh giá
                    </button>
                    <button
                      onClick={() => setReviewing(null)}
                      className="text-xs font-bold px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Modal Hủy Đơn Hàng */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#10243A]/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 text-[#10243A] shadow-2xl relative animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2 text-red-600 font-extrabold text-sm">
                <AlertCircle className="w-4 h-4" />
                <span>Hủy Đơn Hàng: {cancellingOrder.orderCode}</span>
              </div>
              <button
                onClick={() => { setCancellingOrder(null); setCancelReason(''); }}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-3">
              Vui lòng chọn hoặc nhập lý do bạn muốn hủy đơn hàng này:
            </p>

            {/* Danh sách lý do mẫu chuẩn Shopee */}
            <div className="space-y-2 mb-4">
              {[
                'Muốn thay đổi địa chỉ nhận hàng',
                'Muốn thay đổi sản phẩm (màu sắc, kích cỡ, số lượng...)',
                'Tìm thấy giá tốt hơn ở nơi khác',
                'Thay đổi ý định, không còn nhu cầu mua',
                'Lý do khác',
              ].map((r) => (
                <label
                  key={r}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    selectedReasonTemplate === r
                      ? 'border-[#F97316] bg-orange-50/70 text-[#10243A] font-bold'
                      : 'border-slate-200 bg-[#F5F7FA] text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="cancelReasonTemplate"
                    checked={selectedReasonTemplate === r}
                    onChange={() => {
                      setSelectedReasonTemplate(r);
                      if (r !== 'Lý do khác') {
                        setCancelReason(r);
                      } else {
                        setCancelReason('');
                      }
                    }}
                    className="accent-[#F97316]"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>

            {/* Ô nhập chi tiết lý do */}
            <div className="mb-4">
              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                Chi tiết lý do hủy <span className="text-red-500">*</span>:
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Nhập chi tiết lý do hủy đơn của bạn..."
                className="w-full text-xs text-[#10243A] rounded-xl p-3 bg-[#F5F7FA] border border-slate-200 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
              />
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => { setCancellingOrder(null); setCancelReason(''); }}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Không Hủy
              </button>
              <button
                type="button"
                disabled={!cancelReason.trim() || isCancelling}
                onClick={handleConfirmCancelOrder}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isCancelling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                Xác Nhận Hủy Đơn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
          <Loader2 className="w-8 h-8 animate-spin text-[#10243A]" />
        </div>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
