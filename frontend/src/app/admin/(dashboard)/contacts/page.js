'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  MessageSquare,
  Send,
  Trash2,
  X,
  Check,
  Clock,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  User,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { formatDateTime } from '@/lib/utils';

export default function AdminContactsPage() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ pendingCount: 0, unreadAdminCount: 0 });

  const [selectedContact, setSelectedContact] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [toast, setToast] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    let isCancelled = false;

    async function loadContacts() {
      try {
        const params = new URLSearchParams();
        if (statusFilter !== 'all') params.append('status', statusFilter);
        if (search.trim()) params.append('search', search.trim());
        params.append('page', page.toString());
        params.append('limit', '15');

        const res = await fetch(`/api/contacts?${params.toString()}`, { cache: 'no-store' });
        const data = await res.json();
        if (!isCancelled && data.success) {
          setContacts(Array.isArray(data.data) ? data.data : []);
          setPagination(data.pagination || { total: 0, totalPages: 1 });
          if (data.summary) setSummary(data.summary);
        }
      } catch (err) {
        console.error('Load contacts error:', err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    loadContacts();
    return () => {
      isCancelled = true;
    };
  }, [statusFilter, search, page, reloadKey]);

  const handleOpenDetail = async (item) => {
    setSelectedContact(item);
    setReplyText('');

    if (!item.isReadByAdmin) {
      try {
        const res = await fetch(`/api/contacts/${item._id}`);
        const data = await res.json();
        if (data.success && data.data) {
          setSelectedContact(data.data);
          setContacts((prev) =>
            prev.map((c) => (c._id === item._id ? { ...c, isReadByAdmin: true } : c))
          );
          window.dispatchEvent(new Event('pery-admin-contacts-updated'));
        }
      } catch {
        // Ignore silent error
      }
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedContact || !replyText.trim()) return;

    setSending(true);
    try {
      const res = await fetch(`/api/contacts/${selectedContact._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: replyText.trim() }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setSelectedContact(data.data);
        setReplyText('');
        setReloadKey((k) => k + 1);
        window.dispatchEvent(new Event('pery-admin-contacts-updated'));
        showToast('Đã gửi phản hồi đến chuông thông báo của khách hàng!');
      } else {
        alert(data.message || 'Không thể gửi phản hồi');
      }
    } catch {
      alert('Lỗi kết nối khi gửi phản hồi');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Bạn có chắc chắn muốn xóa phản hồi này không?')) return;

    setDeletingId(id);
    try {
      const res = await fetch(`/api/contacts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        if (selectedContact?._id === id) setSelectedContact(null);
        setReloadKey((k) => k + 1);
        window.dispatchEvent(new Event('pery-admin-contacts-updated'));
        showToast('Đã xóa phản hồi thành công');
      } else {
        alert(data.message || 'Xóa thất bại');
      }
    } catch {
      alert('Lỗi khi xóa phản hồi');
    } finally {
      setDeletingId(null);
    }
  };

  const getRepliesList = (contact) => {
    if (!contact) return [];
    if (Array.isArray(contact.replies) && contact.replies.length > 0) return contact.replies;
    if (contact.adminReply) {
      return [
        {
          _id: 'latest',
          senderName: contact.repliedBy || 'PERY SPORT CSKH',
          content: contact.adminReply,
          createdAt: contact.repliedAt,
        },
      ];
    }
    return [];
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#10243A] text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Search */}
      <div className="flex justify-center">
        <div className="flex items-center gap-2 w-full max-w-md bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-xs text-xs">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Tìm theo Tên KH, Email, SĐT, nội dung..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="flex-1 bg-transparent focus:outline-none text-slate-700 placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPage(1);
              }}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#10243A]">Quản Lý Liên Hệ & Phản Hồi</h1>
          <p className="text-xs text-slate-500 mt-1">
            Tiếp nhận tin nhắn từ mục Liên Hệ và gửi phản hồi trực tiếp tới chuông thông báo của khách hàng
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="bg-amber-100 text-amber-800 font-extrabold px-3 py-1.5 rounded-xl flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Chờ phản hồi: {summary.pendingCount}
          </span>
          <span className="bg-slate-200/80 text-slate-700 font-bold px-3 py-1.5 rounded-xl">
            Tổng: {pagination.total}
          </span>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 flex items-center gap-2 flex-wrap text-xs">
        <span className="font-bold text-slate-500 shrink-0">Trạng thái:</span>
        {[
          { key: 'all', label: 'Tất cả' },
          { key: 'pending', label: 'Chờ phản hồi' },
          { key: 'replied', label: 'Đã phản hồi' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setStatusFilter(item.key);
              setPage(1);
              setLoading(true);
            }}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
              statusFilter === item.key
                ? 'bg-[#10243A] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-16 text-center text-slate-400 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#F97316]" />
            <span className="text-xs font-semibold">Đang tải danh sách phản hồi...</span>
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-600">Chưa có phản hồi nào</p>
            <p className="text-xs text-slate-400">
              Khi khách hàng gửi tin nhắn từ trang Liên Hệ Với Chúng Tôi, dữ liệu sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Khách Hàng</th>
                  <th className="py-3.5 px-5">Nội Dung Liên Hệ</th>
                  <th className="py-3.5 px-5">Trạng Thái</th>
                  <th className="py-3.5 px-5">Thời Gian</th>
                  <th className="py-3.5 px-5 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {contacts.map((item) => (
                  <tr
                    key={item._id}
                    className={`transition-colors ${
                      !item.isReadByAdmin ? 'bg-orange-50/40 hover:bg-orange-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-4 px-5 align-top">
                      <div className="flex items-start gap-2">
                        {!item.isReadByAdmin && (
                          <span className="w-2 h-2 rounded-full bg-[#F97316] mt-1.5 shrink-0" title="Chưa đọc" />
                        )}
                        <div>
                          <p className="font-extrabold text-[#10243A]">{item.fullName}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.email}</p>
                          <p className="text-[11px] text-slate-400">{item.phone}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-5 align-top max-w-md">
                      <p className="text-slate-700 font-medium line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                      {item.status === 'replied' && item.adminReply && (
                        <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1.5 mt-2 line-clamp-1">
                          <strong>Phản hồi:</strong> {item.adminReply}
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-5 align-top whitespace-nowrap">
                      {item.status === 'replied' ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Đã phản hồi
                          </span>
                          <p className="text-[10px] text-slate-400">
                            {item.isReadByCustomer ? 'Khách đã xem' : 'Chờ khách xem'}
                          </p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                          <Clock className="w-3 h-3" /> Chờ phản hồi
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-5 align-top whitespace-nowrap text-slate-500">
                      <p className="font-semibold">{formatDateTime(item.createdAt)}</p>
                      {item.repliedAt && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          TL: {formatDateTime(item.repliedAt)}
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(item)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                            item.status === 'pending'
                              ? 'bg-[#F97316] hover:bg-[#ea580c] text-white'
                              : 'bg-[#10243A] hover:bg-[#F97316] text-white'
                          }`}
                        >
                          {item.status === 'pending' ? (
                            <>
                              <Send className="w-3.5 h-3.5" /> Phản hồi
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Chi tiết
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          disabled={deletingId === item._id}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                          title="Xóa phản hồi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Trang <strong>{page}</strong> / {pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reply Modal */}
      {selectedContact && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#10243A] text-white flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-orange-300 block">
                  Chi Tiết Liên Hệ Khách Hàng
                </span>
                <h3 className="text-base font-black">{selectedContact.fullName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedContact(null)}
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span className="font-bold truncate">{selectedContact.fullName}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span className="font-semibold">{selectedContact.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span className="font-semibold truncate">{selectedContact.email}</span>
                </div>
              </div>

              {/* Customer Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold uppercase text-slate-500">Nội dung khách hàng gửi</span>
                  <span className="text-slate-400">{formatDateTime(selectedContact.createdAt)}</span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                  {selectedContact.message}
                </div>
              </div>

              {/* Admin Replies History */}
              {getRepliesList(selectedContact).length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold uppercase text-emerald-700">
                      Lịch sử phản hồi từ Admin
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {selectedContact.isReadByCustomer ? '✓ Khách hàng đã xem' : '• Đã gửi chuông thông báo (chờ khách xem)'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {getRepliesList(selectedContact).map((rep, idx) => (
                      <div
                        key={rep._id || idx}
                        className="bg-orange-50/80 border border-orange-200 rounded-2xl p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-extrabold text-[#F97316] flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> {rep.senderName || 'PERY SPORT CSKH'}
                          </span>
                          {rep.createdAt && (
                            <span className="text-slate-400">{formatDateTime(rep.createdAt)}</span>
                          )}
                        </div>
                        <p className="text-xs text-[#10243A] whitespace-pre-line leading-relaxed">
                          {rep.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reply Form */}
              <form onSubmit={handleSendReply} className="space-y-3 pt-2 border-t border-slate-100">
                <label className="text-xs font-extrabold text-[#10243A] block">
                  {selectedContact.status === 'replied'
                    ? 'Gửi thêm phản hồi mới tới khách hàng'
                    : 'Nhập nội dung phản hồi gửi tới khách hàng'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Nhập câu trả lời tư vấn cho khách hàng... Khi gửi, khách hàng sẽ nhận được thông báo ngay tại chuông thông báo trên website."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-800 focus:outline-none focus:border-[#10243A] focus:bg-white transition-all"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedContact(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="px-5 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#F97316] disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {sending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Đang gửi...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" /> Gửi Phản Hồi Đến Khách Hàng
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
