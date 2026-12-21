'use client';

import React, { useState, useEffect } from 'react';
import {
  Check,
  Upload,
  Image as ImageIcon,
  Save,
  RotateCcw,
  ExternalLink,
  Loader2,
  Sparkles,
  Plus,
  X,
  Trash2,
} from 'lucide-react';

const SLIDE_SLOTS = [
  { key: 'new-arrival', label: 'Ảnh 1: Sản Phẩm Mới', shortLabel: 'Sản Phẩm Mới', defaultUrl: '/banner-san-pham-moi.jpg' },
  { key: 'hot-deal', label: 'Ảnh 2: Hot Deal', shortLabel: 'Hot Deal', defaultUrl: '/banner-hot-deal.jpg' },
  { key: 'best-seller', label: 'Ảnh 3: Bán Chạy', shortLabel: 'Bán Chạy', defaultUrl: '/banner-ban-chay.jpg' },
  { key: 'brand-hero', label: 'Ảnh 4: PERY SPORT', shortLabel: 'PERY SPORT', defaultUrl: '/banneruutien.png' },
];

const DEFAULT_IMAGES = SLIDE_SLOTS.map((s) => s.defaultUrl);

function resolveBannerImages(banner) {
  if (Array.isArray(banner?.images) && banner.images.length === 4) {
    return banner.images.map((img, idx) => img || DEFAULT_IMAGES[idx]);
  }
  return [
    DEFAULT_IMAGES[0],
    DEFAULT_IMAGES[1],
    DEFAULT_IMAGES[2],
    banner?.desktopImage || DEFAULT_IMAGES[3],
  ];
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [toast, setToast] = useState('');

  // Danh mục banner đang chọn để xem trước & chỉnh sửa 4 ảnh
  const [bannerId, setBannerId] = useState(null);
  const [title, setTitle] = useState('PERY SPORT - Bộ Banner Trang Chủ');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState(DEFAULT_IMAGES);
  const [isActive, setIsActive] = useState(true);

  // Modal Thêm Danh Mục Banner (bắt buộc đủ 4 ảnh)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalUploadingIndex, setModalUploadingIndex] = useState(null);
  const [modalSaving, setModalSaving] = useState(false);
  const [newBannerForm, setNewBannerForm] = useState({
    title: '',
    images: ['', '', '', ''],
    displayOrder: 0,
    isActive: true,
  });

  const selectBanner = (b) => {
    if (!b) {
      setBannerId(null);
      setTitle('PERY SPORT - Bộ Banner Trang Chủ');
      setDescription('');
      setImages(DEFAULT_IMAGES);
      setIsActive(true);
      setPreviewIndex(0);
      return;
    }
    setBannerId(b._id);
    setTitle(b.title || 'PERY SPORT - Bộ Banner Trang Chủ');
    setDescription(b.description || '');
    setImages(resolveBannerImages(b));
    setIsActive(b.isActive !== undefined ? b.isActive : true);
    setPreviewIndex(0);
  };

  const fetchBanners = async (selectId = null) => {
    setLoading(true);
    try {
      const res = await fetch('/api/banners');
      const data = await res.json();
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        setBanners(data.data);
        const target = selectId
          ? data.data.find((b) => b._id === selectId) || data.data[0]
          : data.data[0];
        selectBanner(target);
      } else {
        setBanners([]);
        selectBanner(null);
      }
    } catch (e) {
      console.error('Lỗi tải banner:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // Upload ảnh cho 1 trong 4 vị trí của banner đang chọn
  const handleSlotUpload = async (slotIndex, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingIndex(slotIndex);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        setImages((prev) => {
          const next = [...prev];
          next[slotIndex] = data.url;
          return next;
        });
        setPreviewIndex(slotIndex);
        showToast(`Đã tải lên ${SLIDE_SLOTS[slotIndex].label}`);
      } else {
        alert(data.message || 'Lỗi tải ảnh');
      }
    } catch {
      alert('Lỗi tải ảnh lên máy chủ');
    } finally {
      setUploadingIndex(null);
      e.target.value = '';
    }
  };

  // Upload ảnh cho 1 trong 4 vị trí trong modal thêm mới
  const handleModalSlotUpload = async (slotIndex, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setModalUploadingIndex(slotIndex);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        setNewBannerForm((prev) => {
          const nextImages = [...prev.images];
          nextImages[slotIndex] = data.url;
          return { ...prev, images: nextImages };
        });
        showToast(`Đã tải lên ${SLIDE_SLOTS[slotIndex].label}`);
      } else {
        alert(data.message || 'Lỗi tải ảnh');
      }
    } catch {
      alert('Lỗi tải ảnh lên máy chủ');
    } finally {
      setModalUploadingIndex(null);
      e.target.value = '';
    }
  };

  // Khôi phục toàn bộ 4 ảnh mặc định cho banner đang chọn
  const handleResetAllDefaults = () => {
    if (confirm('Khôi phục cả 4 ảnh banner về ảnh mặc định ban đầu?')) {
      setImages(DEFAULT_IMAGES);
      showToast('Đã khôi phục 4 ảnh banner mặc định');
    }
  };

  // Mở modal thêm danh mục banner mới
  const handleOpenAddModal = () => {
    setNewBannerForm({
      title: '',
      images: ['', '', '', ''],
      displayOrder: banners.length,
      isActive: true,
    });
    setIsAddModalOpen(true);
  };

  // Tạo danh mục banner mới (bắt buộc đủ 4 ảnh)
  const handleCreateBanner = async (e) => {
    e.preventDefault();
    const cleanedImages = newBannerForm.images.map((img) => img.trim());

    if (!newBannerForm.title.trim()) {
      alert('Vui lòng nhập tên danh mục banner');
      return;
    }
    if (cleanedImages.some((img) => !img)) {
      alert('Mỗi danh mục banner bắt buộc phải có đủ 4 ảnh giống Trang Chủ!');
      return;
    }

    setModalSaving(true);
    try {
      const payload = {
        title: newBannerForm.title.trim(),
        description: '',
        images: cleanedImages,
        desktopImage: cleanedImages[3],
        mobileImage: cleanedImages[3],
        ctaText: 'Khám Phá Ngay',
        ctaLink: '/products',
        displayOrder: Number(newBannerForm.displayOrder) || 0,
        isActive: newBannerForm.isActive,
      };

      const res = await fetch('/api/banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        setIsAddModalOpen(false);
        showToast('Thêm danh mục banner (4 ảnh) thành công!');
        await fetchBanners(data.data?._id);
      } else {
        alert(data.message || 'Lỗi khi thêm danh mục banner');
      }
    } catch {
      alert('Lỗi kết nối máy chủ');
    } finally {
      setModalSaving(false);
    }
  };

  // Xóa danh mục banner
  const handleDeleteBanner = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Bạn có chắc chắn muốn xóa danh mục banner này?')) return;

    try {
      const res = await fetch(`/api/banners/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast('Đã xóa danh mục banner thành công');
        await fetchBanners();
      } else {
        alert(data.message || 'Lỗi khi xóa banner');
      }
    } catch {
      alert('Lỗi kết nối máy chủ');
    }
  };

  // Lưu cập nhật 4 ảnh của danh mục banner đang chọn
  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedImages = images.map((img) => String(img || '').trim());
    if (cleanedImages.some((img) => !img)) {
      alert('Mỗi danh mục banner phải có đủ 4 ảnh trước khi lưu!');
      return;
    }

    setSaving(true);
    try {
      const currentBanner = banners.find((b) => b._id === bannerId);
      const payload = {
        title: title || 'PERY SPORT - Bộ Banner Trang Chủ',
        description,
        images: cleanedImages,
        desktopImage: cleanedImages[3],
        mobileImage: cleanedImages[3],
        ctaText: 'Khám Phá Ngay',
        ctaLink: '/products',
        displayOrder: currentBanner?.displayOrder ?? 0,
        isActive,
      };

      const url = bannerId ? `/api/banners/${bannerId}` : '/api/banners';
      const method = bannerId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        const savedId = data.data?._id || bannerId;
        showToast('Cập nhật bộ 4 ảnh Banner Trang Chủ thành công!');
        await fetchBanners(savedId);
      } else {
        alert(data.message || 'Lỗi khi lưu banner');
      }
    } catch {
      alert('Lỗi kết nối máy chủ');
    } finally {
      setSaving(false);
    }
  };

  const filledModalCount = newBannerForm.images.filter((img) => img.trim()).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#10243A]" />
        <p className="text-xs text-slate-500 font-semibold">Đang tải dữ liệu Banner Trang Chủ...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Toast thông báo */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#10243A] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Header trang */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-[#10243A]">Quản Lý Banner Trang Chủ</h1>
            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Bộ 4 Ảnh / Danh Mục
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Mỗi danh mục banner gồm đúng 4 ảnh tương ứng 4 slide trên Trang Chủ (Sản Phẩm Mới, Hot Deal, Bán Chạy, PERY SPORT).
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-[#10243A] hover:text-white text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-xs shrink-0"
          >
            <span>Xem Trang Chủ</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-extrabold px-4 py-2.5 rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Danh Mục Banner</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Khung Xem Trước & Chỉnh Sửa 4 Ảnh */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-[#10243A] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#F97316]" />
              Danh Mục Đang Chọn: <span className="text-[#F97316]">{title}</span>
            </h2>
            <button
              type="button"
              onClick={handleResetAllDefaults}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Khôi Phục 4 Ảnh Gốc</span>
            </button>
          </div>

          {/* Live Preview giống 4 slide trên Trang Chủ */}
          <div className="relative w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 aspect-16/9 md:aspect-21/9 shadow-inner">
            <img
              src={images[previewIndex] || DEFAULT_IMAGES[previewIndex]}
              alt={SLIDE_SLOTS[previewIndex].label}
              className="w-full h-full object-cover object-center transition-all duration-300"
            />
            <div className="absolute inset-0 bg-black/20 pointer-events-none" />

            <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur-xs text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20">
              Live Preview — {SLIDE_SLOTS[previewIndex].label}
            </div>

            {/* 4 nút chuyển slide giống hệt Trang Chủ */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-1.5 rounded-full max-w-[calc(100%-2rem)] overflow-x-auto">
              {SLIDE_SLOTS.map((slot, idx) => (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() => setPreviewIndex(idx)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                    previewIndex === idx
                      ? 'bg-[#F97316] text-white'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {slot.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Lưới 4 ô chỉnh sửa từng ảnh của danh mục */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            {SLIDE_SLOTS.map((slot, idx) => (
              <div
                key={slot.key}
                onClick={() => setPreviewIndex(idx)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                  previewIndex === idx
                    ? 'border-[#F97316] bg-orange-50/30'
                    : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#10243A]">{slot.label}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500">
                    Slide {idx + 1}/4
                  </span>
                </div>

                <div className="aspect-16/9 rounded-lg overflow-hidden bg-slate-900 border border-slate-200">
                  <img
                    src={images[idx] || slot.defaultUrl}
                    alt={slot.label}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 bg-[#10243A] hover:bg-[#F97316] text-white text-[11px] font-bold px-3 py-2 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    {uploadingIndex === idx ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Đổi Ảnh Slide {idx + 1}</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingIndex !== null}
                      onChange={(e) => handleSlotUpload(idx, e)}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImages((prev) => {
                        const next = [...prev];
                        next[idx] = slot.defaultUrl;
                        return next;
                      });
                    }}
                    className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                    title="Khôi phục ảnh gốc của slide này"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Nút lưu thay đổi */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || uploadingIndex !== null}
            className="bg-[#10243A] hover:bg-[#F97316] text-white text-sm font-extrabold px-8 py-3.5 rounded-2xl transition-all shadow-md hover:shadow-xl inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang Lưu 4 Ảnh Banner...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Lưu Cập Nhật Bộ 4 Ảnh Banner</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Danh sách các danh mục banner (mỗi danh mục hiện đủ 4 ảnh mini 2x2) */}
      {banners.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#10243A]">
              Danh Sách Danh Mục Banner ({banners.length})
            </h2>
            <span className="text-[11px] text-slate-400">Bấm vào danh mục để xem trước & sửa đủ 4 ảnh</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {banners.map((b) => {
              const isSelected = b._id === bannerId;
              const quadImages = resolveBannerImages(b);
              return (
                <div
                  key={b._id}
                  onClick={() => selectBanner(b)}
                  className={`rounded-xl border overflow-hidden cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#F97316] ring-2 ring-[#F97316]/20 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="relative grid grid-cols-2 gap-0.5 bg-slate-900 aspect-16/9 overflow-hidden">
                    {quadImages.map((img, i) => (
                      <img
                        key={i}
                        src={img}
                        alt={`${b.title} - ảnh ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ))}
                    <span
                      className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        b.isActive ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'
                      }`}
                    >
                      {b.isActive ? 'Đang bật' : 'Đang ẩn'}
                    </span>
                    <span className="absolute bottom-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/70 text-white">
                      4/4 ảnh
                    </span>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2 bg-white">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#10243A] truncate">{b.title}</p>
                      <p className="text-[10px] text-slate-400">Thứ tự: {b.displayOrder ?? 0}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteBanner(b._id, e)}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                      title="Xóa danh mục banner"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Thêm Danh Mục Banner Mới (Bắt buộc đủ 4 ảnh) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-[#10243A]">Thêm Danh Mục Banner Mới (Đủ 4 Ảnh)</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tải đủ 4 ảnh tương ứng 4 slide trên Trang Chủ ({filledModalCount}/4 ảnh)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBanner} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    Tên Danh Mục Banner (*)
                  </label>
                  <input
                    type="text"
                    required
                    value={newBannerForm.title}
                    onChange={(e) => setNewBannerForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="VD: Banner Bộ Sưu Tập Hè 2026"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-[#10243A]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Thứ Tự Hiển Thị</label>
                  <input
                    type="number"
                    min="0"
                    value={newBannerForm.displayOrder}
                    onChange={(e) =>
                      setNewBannerForm((prev) => ({ ...prev, displayOrder: e.target.value }))
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 focus:outline-none focus:border-[#10243A]"
                  />
                </div>
              </div>

              {/* 4 ô ảnh bắt buộc */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">
                    Bộ 4 Ảnh Banner Bắt Buộc ({filledModalCount}/4)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewBannerForm((prev) => ({ ...prev, images: [...DEFAULT_IMAGES] }))
                    }
                    className="text-[11px] font-bold text-[#F97316] hover:underline cursor-pointer"
                  >
                    Điền nhanh 4 ảnh mặc định
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SLIDE_SLOTS.map((slot, idx) => (
                    <div
                      key={slot.key}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#10243A] text-[11px]">{slot.label} (*)</span>
                        {newBannerForm.images[idx] ? (
                          <span className="text-[10px] font-bold text-emerald-600">Đã có ảnh</span>
                        ) : (
                          <span className="text-[10px] font-bold text-red-500">Bắt buộc</span>
                        )}
                      </div>

                      <div className="aspect-16/9 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center">
                        {newBannerForm.images[idx] ? (
                          <img
                            src={newBannerForm.images[idx]}
                            alt={slot.label}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] text-slate-400">Chưa chọn ảnh {idx + 1}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          required
                          value={newBannerForm.images[idx]}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewBannerForm((prev) => {
                              const next = [...prev.images];
                              next[idx] = val;
                              return { ...prev, images: next };
                            });
                          }}
                          placeholder="Link ảnh hoặc bấm Tải lên..."
                          className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono focus:outline-none focus:border-[#10243A]"
                        />
                        <label className="bg-[#10243A] hover:bg-[#F97316] text-white font-bold px-2.5 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1 shrink-0 text-[11px] transition-colors">
                          {modalUploadingIndex === idx ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>Tải lên</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={modalUploadingIndex !== null}
                            onChange={(e) => handleModalSlotUpload(idx, e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newBannerForm.isActive}
                  onChange={(e) =>
                    setNewBannerForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="accent-[#F97316] w-4 h-4"
                />
                <span>Kích hoạt hiển thị danh mục banner này trên Trang Chủ</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={modalSaving || modalUploadingIndex !== null || filledModalCount < 4}
                  className="px-5 py-2.5 bg-[#10243A] hover:bg-[#F97316] text-white font-bold rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {modalSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang thêm...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm Danh Mục Banner ({filledModalCount}/4)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
