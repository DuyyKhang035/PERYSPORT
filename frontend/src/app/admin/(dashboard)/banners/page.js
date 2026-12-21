'use client';

import React, { useState, useEffect } from 'react';
import {
  Check,
  Upload,
  Save,
  RotateCcw,
  Loader2,
  Plus,
  X,
} from 'lucide-react';

const SLIDE_SLOTS = [
  { key: 'new-arrival', label: 'Sản Phẩm Mới', defaultUrl: '/banner-slide-san-pham-moi.png' },
  { key: 'hot-deal', label: 'Hot Deal', defaultUrl: '/banner-slide-hot-deal.png' },
  { key: 'best-seller', label: 'Bán Chạy', defaultUrl: '/banner-slide-ban-chay.png' },
  { key: 'brand-hero', label: 'PERY SPORT', defaultUrl: '/banneruutien.png' },
];

const DEFAULT_IMAGES = SLIDE_SLOTS.map((s) => s.defaultUrl);

function resolveBannerImages(banner) {
  if (Array.isArray(banner?.images) && banner.images.length > 0) {
    return SLIDE_SLOTS.map(
      (slot, idx) => banner.images[idx] || (idx === 3 ? banner?.desktopImage : '') || slot.defaultUrl
    );
  }
  return [
    DEFAULT_IMAGES[0],
    DEFAULT_IMAGES[1],
    DEFAULT_IMAGES[2],
    banner?.desktopImage || DEFAULT_IMAGES[3],
  ];
}

// Chuyển ảnh thành Data URL JPEG nén gọn để lưu trực tiếp trong collection banners (không qua collection uploads)
function fileToBannerDataUrl(file, maxWidth = 1440, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('File không phải hình ảnh hợp lệ'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function isDataUri(val) {
  return typeof val === 'string' && val.startsWith('data:image/');
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [toast, setToast] = useState('');

  const [bannerId, setBannerId] = useState(null);
  const [title, setTitle] = useState('PERY SPORT');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState(DEFAULT_IMAGES);
  const [isActive, setIsActive] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [modalUploadingIndex, setModalUploadingIndex] = useState(null);
  const [modalSaving, setModalSaving] = useState(false);
  const [newBannerForm, setNewBannerForm] = useState({
    title: '',
    images: ['', '', '', ''],
    isActive: true,
  });

  const selectBanner = (b) => {
    if (!b) {
      setBannerId(null);
      setTitle('PERY SPORT');
      setDescription('');
      setImages(DEFAULT_IMAGES);
      setIsActive(true);
      setPreviewIndex(0);
      return;
    }
    setBannerId(b._id);
    setTitle(b.title || 'PERY SPORT');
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
        const activeOne = data.data.find((b) => b.isActive) || data.data[0];
        const target = selectId
          ? data.data.find((b) => b._id === selectId) || activeOne
          : activeOne;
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

  const handleSlotUpload = async (slotIndex, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingIndex(slotIndex);
    try {
      const dataUrl = await fileToBannerDataUrl(file);
      setImages((prev) => {
        const next = [...prev];
        next[slotIndex] = dataUrl;
        return next;
      });
      setPreviewIndex(slotIndex);
      showToast('Đã chọn ảnh, bấm Lưu thay đổi để lưu vào banners');
    } catch (err) {
      alert(err.message || 'Lỗi đọc ảnh');
    } finally {
      setUploadingIndex(null);
      e.target.value = '';
    }
  };

  const handleModalSlotUpload = async (slotIndex, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setModalUploadingIndex(slotIndex);
    try {
      const dataUrl = await fileToBannerDataUrl(file);
      setNewBannerForm((prev) => {
        const nextImages = [...prev.images];
        nextImages[slotIndex] = dataUrl;
        return { ...prev, images: nextImages };
      });
      showToast('Đã chọn ảnh');
    } catch (err) {
      alert(err.message || 'Lỗi đọc ảnh');
    } finally {
      setModalUploadingIndex(null);
      e.target.value = '';
    }
  };

  const handleResetAllDefaults = () => {
    if (confirm('Khôi phục lại các ảnh banner mặc định?')) {
      setImages(DEFAULT_IMAGES);
      showToast('Đã khôi phục ảnh mặc định');
    }
  };

  const handleOpenAddModal = () => {
    setNewBannerForm({
      title: '',
      images: ['', '', '', ''],
      isActive: true,
    });
    setIsAddModalOpen(true);
  };

  const handleCreateBanner = async (e) => {
    e.preventDefault();
    const cleanedImages = newBannerForm.images.map((img) => img.trim());
    const hasAnyImage = cleanedImages.some(Boolean);

    if (!newBannerForm.title.trim()) {
      alert('Vui lòng nhập tên banner');
      return;
    }
    if (!hasAnyImage) {
      alert('Vui lòng tải lên hoặc dán ít nhất 1 ảnh');
      return;
    }

    setModalSaving(true);
    try {
      const mainImage = cleanedImages[3] || cleanedImages.find(Boolean) || DEFAULT_IMAGES[3];
      const payload = {
        title: newBannerForm.title.trim(),
        description: '',
        images: cleanedImages,
        desktopImage: mainImage,
        mobileImage: mainImage,
        ctaText: 'Khám Phá Ngay',
        ctaLink: '/products',
        displayOrder: 0,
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
        showToast('Đã thêm banner mới');
        await fetchBanners(data.data?._id);
      } else {
        alert(data.message || 'Lỗi khi thêm banner');
      }
    } catch {
      alert('Lỗi kết nối máy chủ');
    } finally {
      setModalSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanedImages = images.map((img) => String(img || '').trim());
    if (!cleanedImages.some(Boolean)) {
      alert('Vui lòng chọn ít nhất 1 ảnh trước khi lưu');
      return;
    }

    setSaving(true);
    try {
      const mainImage = cleanedImages[3] || cleanedImages.find(Boolean) || DEFAULT_IMAGES[3];
      const payload = {
        title: title || 'PERY SPORT',
        description,
        images: cleanedImages,
        desktopImage: mainImage,
        mobileImage: mainImage,
        ctaText: 'Khám Phá Ngay',
        ctaLink: '/products',
        displayOrder: 0,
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
        showToast('Đã lưu ảnh trực tiếp vào collection banners');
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

  const hasModalImage = newBannerForm.images.some((img) => img.trim());

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#10243A]" />
        <p className="text-xs text-slate-500">Đang tải banner...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#10243A] text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400" /> {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-[#10243A]">Quản Lý Banner</h1>
          <p className="text-xs text-slate-500 mt-1">
            Quản lý ảnh banner hiển thị trên trang chủ.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Danh Mục Banner</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#10243A]">{title}</h2>
            <button
              type="button"
              onClick={handleResetAllDefaults}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Khôi phục mặc định</span>
            </button>
          </div>

          {/* Xem trước banner */}
          <div className="relative w-full rounded-xl overflow-hidden bg-[#0A1624] border border-slate-200 aspect-16/9 md:aspect-21/9">
            <img
              src={images[previewIndex] || DEFAULT_IMAGES[previewIndex]}
              alt={SLIDE_SLOTS[previewIndex].label}
              className="w-full h-full object-cover object-center"
            />

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/55 border border-white/15 px-2 py-1 rounded-full max-w-[calc(100%-2rem)] overflow-x-auto">
              {SLIDE_SLOTS.map((slot, idx) => (
                <button
                  key={slot.key}
                  type="button"
                  onClick={() => setPreviewIndex(idx)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    previewIndex === idx
                      ? 'bg-[#F97316] text-white'
                      : 'text-slate-200 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          </div>

          {/* Danh sách ảnh trong danh mục */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SLIDE_SLOTS.map((slot, idx) => {
              const val = images[idx] || '';
              const storedInline = isDataUri(val);
              const sizeKb = storedInline ? Math.round((val.length * 0.75) / 1024) : 0;

              return (
                <div
                  key={slot.key}
                  onClick={() => setPreviewIndex(idx)}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                    previewIndex === idx
                      ? 'border-[#F97316] bg-orange-50/20'
                      : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#10243A]">{slot.label}</span>
                    {storedInline && (
                      <span className="text-[10px] text-emerald-700 font-semibold">
                        Lưu trong banners (~{sizeKb} KB)
                      </span>
                    )}
                  </div>

                  <div className="aspect-16/9 rounded-lg overflow-hidden bg-[#0A1624] border border-slate-200">
                    <img
                      src={val || slot.defaultUrl}
                      alt={slot.label}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-500 block mb-1">
                      Đường dẫn ảnh
                    </label>
                    <input
                      type="text"
                      value={storedInline ? '' : val}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setImages((prev) => {
                          const next = [...prev];
                          next[idx] = nextVal;
                          return next;
                        });
                      }}
                      placeholder={
                        storedInline
                          ? 'Ảnh đang lưu trong DB (dán link mới để thay thế)'
                          : 'Dán link ảnh https://... hoặc bấm Đổi ảnh'
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-slate-700 focus:outline-none focus:border-[#10243A]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      {uploadingIndex === idx ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Đang xử lý...</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Đổi ảnh</span>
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
                      className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                      title="Khôi phục ảnh gốc"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploadingIndex !== null}
            className="bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-bold px-6 py-3 rounded-xl transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Lưu thay đổi</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Modal thêm danh mục banner */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#10243A]">Thêm Danh Mục Banner</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateBanner} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Tên danh mục banner
                </label>
                <input
                  type="text"
                  required
                  value={newBannerForm.title}
                  onChange={(e) => setNewBannerForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Nhập tên banner..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-[#10243A]"
                />
              </div>

              <div className="space-y-2">
                <span className="font-semibold text-slate-700 block">Hình ảnh banner</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SLIDE_SLOTS.map((slot, idx) => {
                    const modalVal = newBannerForm.images[idx] || '';
                    const storedInline = isDataUri(modalVal);

                    return (
                      <div
                        key={slot.key}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                      >
                        <span className="font-semibold text-[#10243A] text-xs block">{slot.label}</span>

                        <div className="aspect-16/9 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center">
                          {modalVal ? (
                            <img
                              src={modalVal}
                              alt={slot.label}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] text-slate-400">Chưa có ảnh</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={storedInline ? '' : modalVal}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNewBannerForm((prev) => {
                                const next = [...prev.images];
                                next[idx] = val;
                                return { ...prev, images: next };
                              });
                            }}
                            placeholder={storedInline ? 'Đã chọn ảnh từ máy' : 'Dán link ảnh...'}
                            className="flex-1 min-w-0 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono focus:outline-none focus:border-[#10243A]"
                          />
                          <label className="bg-[#10243A] hover:bg-[#F97316] text-white font-semibold px-2.5 py-1.5 rounded-lg cursor-pointer inline-flex items-center gap-1 shrink-0 text-[11px] transition-colors">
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
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newBannerForm.isActive}
                  onChange={(e) =>
                    setNewBannerForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="accent-[#F97316] w-4 h-4"
                />
                <span>Hiển thị trên trang chủ</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={modalSaving || modalUploadingIndex !== null || !hasModalImage}
                  className="px-5 py-2 bg-[#10243A] hover:bg-[#F97316] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {modalSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <span>Lưu banner</span>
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
