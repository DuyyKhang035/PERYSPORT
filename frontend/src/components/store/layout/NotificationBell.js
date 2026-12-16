'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  ChevronLeft,
  MessageSquare,
  ShieldCheck,
  Send,
  ShoppingBag,
  KeyRound,
  Mail,
  ExternalLink,
} from 'lucide-react';
import { formatDateTime, formatVND } from '@/lib/utils';

function getNotificationBadge(item) {
  switch (item.type) {
    case 'order_success':
      return {
        label: 'Đặt hàng thành công',
        icon: ShoppingBag,
        colorClass: 'text-emerald-700',
        bgClass: 'bg-emerald-100 text-emerald-700',
      };
    case 'password_changed':
      return {
        label: 'Bảo mật tài khoản',
        icon: KeyRound,
        colorClass: 'text-blue-700',
        bgClass: 'bg-blue-100 text-blue-700',
      };
    case 'contact_reply':
      return {
        label: 'Admin đã phản hồi',
        icon: CheckCircle2,
        colorClass: 'text-emerald-700',
        bgClass: 'bg-emerald-100 text-emerald-700',
      };
    default:
      return {
        label: 'Đang chờ phản hồi',
        icon: Clock,
        colorClass: 'text-amber-600',
        bgClass: 'bg-amber-100 text-amber-700',
      };
  }
}

export default function NotificationBell({ isOpen, onToggle, onClose }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef(null);

  useEffect(() => {
    let isCancelled = false;

    async function fetchNotifications() {
      try {
        const res = await fetch('/api/notifications/my', { cache: 'no-store' });
        const data = await res.json();
        if (!isCancelled && data.success) {
          setItems(Array.isArray(data.data) ? data.data : []);
          setUnreadCount(Number(data.unreadCount) || 0);
        }
      } catch {
        // Ignore polling network errors
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    fetchNotifications();

    const interval = setInterval(fetchNotifications, 20000);
    window.addEventListener('focus', fetchNotifications);
    window.addEventListener('pery-notifications-updated', fetchNotifications);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', fetchNotifications);
      window.removeEventListener('pery-notifications-updated', fetchNotifications);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;

    async function refreshOnOpen() {
      try {
        const res = await fetch('/api/notifications/my', { cache: 'no-store' });
        const data = await res.json();
        if (!isCancelled && data.success) {
          setItems(Array.isArray(data.data) ? data.data : []);
          setUnreadCount(Number(data.unreadCount) || 0);
        }
      } catch {
        // Ignore silent error
      }
    }

    refreshOnOpen();

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setSelectedKey(null);
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      isCancelled = true;
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  const handleToggle = () => {
    if (isOpen) {
      setSelectedKey(null);
    }
    onToggle();
  };

  const handleClose = () => {
    setSelectedKey(null);
    onClose();
  };

  const getItemKey = (item) => `${item.source}:${item._id}`;

  const handleOpenItem = async (item) => {
    setSelectedKey(getItemKey(item));
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((c) => (getItemKey(c) === getItemKey(item) ? { ...c, isRead: true } : c))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      try {
        const res = await fetch('/api/notifications/my', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item._id, source: item.source }),
        });
        const data = await res.json();
        if (data.success && typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Ignore silent error
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setItems((prev) => prev.map((c) => ({ ...c, isRead: true })));
    setUnreadCount(0);
    try {
      await fetch('/api/notifications/my', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      // Ignore silent error
    }
  };

  const selectedItem = items.find((c) => getItemKey(c) === selectedKey) || null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={`relative p-2.5 rounded-full transition-all cursor-pointer ${
          isOpen
            ? 'bg-[#10243A] text-white shadow-md'
            : 'text-slate-800 hover:text-[#F97316] bg-slate-50 hover:bg-orange-50'
        }`}
        aria-label="Thông báo"
        title="Thông báo đơn hàng, bảo mật & phản hồi"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-[#F97316] text-white text-[11px] font-extrabold min-w-5 h-5 px-1 rounded-full flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-12 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white shadow-2xl rounded-2xl border border-slate-200 overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 bg-[#10243A] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#F97316] shrink-0" />
              <span className="text-xs font-extrabold truncate">Thông Báo Của Bạn</span>
              {unreadCount > 0 && (
                <span className="bg-[#F97316] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0">
                  {unreadCount} mới
                </span>
              )}
            </div>
            {unreadCount > 0 && !selectedItem && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-bold text-orange-300 hover:text-white flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Đã đọc hết
              </button>
            )}
          </div>

          {/* Body */}
          {selectedItem ? (
            <div className="p-4 space-y-3 max-h-96 overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#10243A] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Quay lại danh sách
              </button>

              {selectedItem.source === 'contact' ? (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase text-slate-400">
                        Tin nhắn của bạn
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatDateTime(selectedItem.originalCreatedAt || selectedItem.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                      {selectedItem.customerMessage}
                    </p>
                  </div>

                  {selectedItem.status === 'replied' ? (
                    <div className="space-y-2">
                      {(selectedItem.replies || []).map((rep, idx) => (
                        <div
                          key={rep._id || idx}
                          className="bg-orange-50 border border-orange-200 rounded-xl p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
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
                  ) : (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-center gap-2">
                      <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>Phản hồi của bạn đã gửi đến quản trị viên và đang chờ trả lời.</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#10243A]">{selectedItem.title}</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      {formatDateTime(selectedItem.createdAt)}
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {selectedItem.message}
                    </p>

                    {selectedItem.type === 'order_success' && selectedItem.meta?.orderCode && (
                      <div className="bg-white border border-slate-200/80 rounded-lg p-2.5 text-[11px] space-y-1 text-slate-600">
                        <div className="flex justify-between">
                          <span>Mã đơn hàng:</span>
                          <strong className="text-[#10243A] font-mono">{selectedItem.meta.orderCode}</strong>
                        </div>
                        {selectedItem.meta.totalAmount !== undefined && (
                          <div className="flex justify-between">
                            <span>Tổng thanh toán:</span>
                            <strong className="text-[#F97316]">{formatVND(selectedItem.meta.totalAmount)}</strong>
                          </div>
                        )}
                        {selectedItem.meta.paymentMethod && (
                          <div className="flex justify-between">
                            <span>Thanh toán:</span>
                            <strong className="text-[#10243A]">{selectedItem.meta.paymentMethod}</strong>
                          </div>
                        )}
                      </div>
                    )}

                    {selectedItem.emailSent && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                        <Mail className="w-3.5 h-3.5" /> Đã gửi email xác nhận
                      </div>
                    )}
                  </div>

                  {selectedItem.link && (
                    <Link
                      href={selectedItem.link}
                      onClick={handleClose}
                      className="w-full py-2.5 px-3 bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>
                        {selectedItem.type === 'order_success' ? 'Xem Chi Tiết Đơn Hàng' : 'Đi Tới Tài Khoản'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          ) : loading ? (
            <div className="p-8 text-center text-xs text-slate-400">Đang tải thông báo...</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#10243A]">Chưa có thông báo mới</p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Thông báo đặt hàng thành công, đổi mật khẩu và phản hồi từ quản trị viên sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {items.map((item) => {
                const isUnread = !item.isRead;
                const badge = getNotificationBadge(item);
                const BadgeIcon = badge.icon;

                return (
                  <button
                    key={getItemKey(item)}
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer block ${
                      isUnread ? 'bg-orange-50/70 hover:bg-orange-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#F97316] shrink-0" />
                        )}
                        <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${badge.colorClass}`}>
                          <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                          {badge.label}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-[#10243A] line-clamp-1 mb-0.5">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {item.message}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
            <Link
              href="/account?section=orders"
              onClick={handleClose}
              className="text-[11px] font-bold text-slate-500 hover:text-[#10243A]"
            >
              Đơn hàng của tôi
            </Link>
            <Link
              href="/contact"
              onClick={handleClose}
              className="text-xs font-extrabold text-[#F97316] hover:underline inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" /> Gửi liên hệ
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
