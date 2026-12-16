'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Header from '@/components/store/layout/Header';
import Footer from '@/components/store/layout/Footer';
import CartDrawer from '@/components/store/cart/CartDrawer';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Bell,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

export default function ContactPage() {
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [myContacts, setMyContacts] = useState([]);

  const loadMyContacts = useCallback(async () => {
    try {
      const res = await fetch('/api/contacts/my', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setMyContacts(data.data);
      }
    } catch {
      // Ignore silent load errors
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function initContactPage() {
      try {
        const [meRes, contactsRes] = await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/contacts/my', { cache: 'no-store' }),
        ]);
        const [meData, contactsData] = await Promise.all([meRes.json(), contactsRes.json()]);

        if (!isCancelled && meData.success && meData.user) {
          setForm((prev) => ({
            ...prev,
            fullName: prev.fullName || meData.user.fullName || '',
            phone: prev.phone || meData.user.phone || '',
            email: prev.email || meData.user.email || '',
          }));
        }

        if (!isCancelled && contactsData.success && Array.isArray(contactsData.data)) {
          setMyContacts(contactsData.data);
        }
      } catch {
        // Ignore silent init errors
      }
    }

    initContactPage();
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || 'Không thể gửi phản hồi. Vui lòng thử lại.');
        return;
      }

      setSubmitted(true);
      setForm((prev) => ({ ...prev, message: '' }));
      loadMyContacts();
      window.dispatchEvent(new Event('pery-notifications-updated'));
    } catch {
      setError('Không thể kết nối máy chủ. Vui lòng thử lại sau.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <Header />
      <CartDrawer />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="text-xs font-bold text-[#F97316] uppercase tracking-widest block mb-1">
            PERY SPORT SUPPORT
          </span>
          <h1 className="text-3xl md:text-4xl font-black text-[#10243A]">Liên Hệ Với Chúng Tôi</h1>
          <p className="text-xs text-slate-500 mt-2">
            Đội ngũ CSKH PERY SPORT luôn sẵn sàng lắng nghe và giải đáp thắc mắc của bạn 24/7.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Info Cards */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-100 text-[#F97316] rounded-2xl shrink-0">
                  <MapPin className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#10243A] mb-1">Showroom Chính</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    188 Nguyễn Trãi, Phường Thượng Đình, Quận Thanh Xuân, Hà Nội
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-100 text-[#F97316] rounded-2xl shrink-0">
                  <Phone className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#10243A] mb-1">Hotline CSKH</h4>
                  <p className="text-xs text-slate-600">
                    <strong>1900 8888</strong> (08:00 - 22:00 Hàng ngày)
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-100 text-[#F97316] rounded-2xl shrink-0">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#10243A] mb-1">Email Hỗ Trợ</h4>
                  <p className="text-xs text-slate-600">support@perysport.vn</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-100 text-[#F97316] rounded-2xl shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#10243A] mb-1">Giờ Mở Cửa</h4>
                  <p className="text-xs text-slate-600">Từ 08:00 đến 22:00 tất cả các ngày trong tuần</p>
                </div>
              </div>
            </div>

            <div className="bg-orange-50/70 border border-orange-200/80 p-5 rounded-3xl flex items-start gap-3.5">
              <div className="p-2.5 bg-white text-[#F97316] rounded-xl shadow-xs shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-[#10243A] mb-1">Nhận phản hồi ngay trên website</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Khi quản trị viên phản hồi tin nhắn của bạn, biểu tượng <strong>chuông thông báo</strong> ở góc trên bên phải thanh điều hướng sẽ báo ngay để bạn theo dõi.
                </p>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            <div className="bg-slate-50 p-8 rounded-3xl border border-slate-200">
              <h3 className="text-lg font-black text-[#10243A] mb-6">Gửi Tin Nhắn Cho PERY SPORT</h3>

              {submitted ? (
                <div className="bg-emerald-50 border border-emerald-200 p-8 rounded-2xl text-center space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h4 className="text-base font-bold text-emerald-800">Cảm Ơn Bạn Đã Phản Hồi!</h4>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Phản hồi của bạn đã được gửi trực tiếp tới quản trị viên PERY SPORT. Bạn sẽ nhận được thông báo tại biểu tượng chuông ở góc phải màn hình ngay khi quản trị viên phản hồi.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" /> Gửi Thêm Phản Hồi Khác
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Họ và Tên (*)</label>
                      <input
                        type="text"
                        required
                        value={form.fullName}
                        onChange={handleChange('fullName')}
                        placeholder="Nguyễn Văn A"
                        className="w-full bg-white border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#10243A]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">Số Điện Thoại (*)</label>
                      <input
                        type="tel"
                        required
                        value={form.phone}
                        onChange={handleChange('phone')}
                        placeholder="0988 123 456"
                        className="w-full bg-white border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#10243A]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Email (*)</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={handleChange('email')}
                      placeholder="email@domain.com"
                      className="w-full bg-white border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#10243A]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Nội Dung Cần Hỗ Trợ (*)</label>
                    <textarea
                      required
                      rows={4}
                      value={form.message}
                      onChange={handleChange('message')}
                      placeholder="Bạn cần tư vấn về size giày, dòng sản phẩm hay đơn hàng..."
                      className="w-full bg-white border border-slate-200 text-xs rounded-xl p-3 focus:outline-none focus:border-[#10243A]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-[#10243A] hover:bg-[#F97316] disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Đang Gửi Phản Hồi...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" /> Gửi Phản Hồi
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Lịch sử phản hồi của khách hàng */}
        {myContacts.length > 0 && (
          <section className="mt-14">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-orange-100 text-[#F97316] rounded-xl">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-[#10243A]">Lịch Sử Liên Hệ & Phản Hồi</h2>
                  <p className="text-xs text-slate-500">Theo dõi các tin nhắn bạn đã gửi và câu trả lời từ PERY SPORT</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myContacts.map((item) => {
                const replies = Array.isArray(item.replies) && item.replies.length > 0
                  ? item.replies
                  : item.adminReply
                    ? [{ _id: 'latest', senderName: item.repliedBy || 'PERY SPORT CSKH', content: item.adminReply, createdAt: item.repliedAt }]
                    : [];

                return (
                  <div
                    key={item._id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-400">
                          Gửi lúc {formatDateTime(item.createdAt)}
                        </span>
                        {item.status === 'replied' ? (
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Đã phản hồi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-700 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                            <Clock className="w-3 h-3" /> Chờ admin phản hồi
                          </span>
                        )}
                      </div>

                      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5">
                        <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">Nội dung của bạn</p>
                        <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">{item.message}</p>
                      </div>

                      {replies.length > 0 && (
                        <div className="space-y-2">
                          {replies.map((rep, idx) => (
                            <div
                              key={rep._id || idx}
                              className="bg-orange-50/80 border border-orange-200 rounded-xl p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[11px] font-extrabold text-[#F97316] flex items-center gap-1">
                                  <ShieldCheck className="w-3.5 h-3.5" /> {rep.senderName || 'PERY SPORT CSKH'}
                                </span>
                                {rep.createdAt && (
                                  <span className="text-[10px] text-slate-400">
                                    {formatDateTime(rep.createdAt)}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#10243A] whitespace-pre-line leading-relaxed">
                                {rep.content}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
