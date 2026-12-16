'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Menu, Bell } from 'lucide-react';

export default function AdminHeader({ onMenuClick, adminInfo }) {
  const [pendingContacts, setPendingContacts] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    async function loadPendingContacts() {
      try {
        const res = await fetch('/api/contacts?status=pending&limit=1', { cache: 'no-store' });
        const data = await res.json();
        if (!isCancelled && data.success && data.summary) {
          setPendingContacts(Number(data.summary.pendingCount) || 0);
        }
      } catch {
        // Ignore silent errors
      }
    }

    loadPendingContacts();
    const timer = setInterval(loadPendingContacts, 25000);
    window.addEventListener('pery-admin-contacts-updated', loadPendingContacts);
    return () => {
      isCancelled = true;
      clearInterval(timer);
      window.removeEventListener('pery-admin-contacts-updated', loadPendingContacts);
    };
  }, []);

  return (
    <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-slate-400">BẢNG QUẢN TRỊ PERY SPORT</span>
          <h2 className="text-sm font-black text-[#10243A]">Xin chào, {adminInfo?.name || 'Administrator'}</h2>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/admin/contacts"
          title="Phản hồi khách hàng chờ trả lời"
          className="relative p-2 rounded-full bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-[#F97316] transition-colors"
        >
          <Bell className="w-4 h-4" />
          {pendingContacts > 0 && (
            <span className="absolute -top-1 -right-1 bg-[#F97316] text-white text-[10px] font-extrabold min-w-4.5 h-4.5 px-1 rounded-full flex items-center justify-center">
              {pendingContacts > 9 ? '9+' : pendingContacts}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
          <div className="w-6 h-6 rounded-full bg-[#10243A] text-white flex items-center justify-center font-bold text-xs">
            A
          </div>
          <span className="text-xs font-bold text-[#10243A]">admin</span>
        </div>
      </div>
    </header>
  );
}
