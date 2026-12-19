'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, Trash2, Upload, Loader2 } from 'lucide-react';
import { slugify } from '@/lib/utils';

const COLOR_PRESETS = [
  { name: 'Đen Navy', code: '#10243A' },
  { name: 'Cam Pery', code: '#F97316' },
  { name: 'Trắng Xám', code: '#E2E8F0' },
  { name: 'Xanh Cobalt', code: '#1D4ED8' },
  { name: 'Đỏ Ruby', code: '#DC2626' },
];

function parseSizes(sizesText) {
  return Array.from(
    new Set(
      String(sizesText || '')
        .split(/[,;\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

function buildSkuPrefix(slug, name, colorName, rowIndex) {
  const baseSlug = (slug || slugify(name) || 'PRODUCT')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .toUpperCase()
    .slice(0, 12);
  const colorPart = (slugify(colorName) || `M${rowIndex + 1}`)
    .toUpperCase()
    .slice(0, 10);
  return `${baseSlug || 'PRODUCT'}-${colorPart}`;
}

export default function NewProductPage() {
  const router = useRouter();

  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Form State
  const [form, setForm] = useState({
    name: '',
    slug: '',
    brand: '',
    categories: [],
    description: '',
    images: [],
    originalPrice: 1500000,
    salePrice: 1500000,
    promotion: '',
    soldCount: 0,
    isActive: true,
    isFeatured: false,
    seoTitle: '',
    seoDescription: '',
  });

  // Mỗi phần tử = 1 hàng ngang cho 1 màu (gôm tất cả size vào 1 ô)
  const [colorRows, setColorRows] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingRowIdx, setUploadingRowIdx] = useState(null);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [bRes, cRes, pRes] = await Promise.all([
          fetch('/api/brands'),
          fetch('/api/categories'),
          fetch('/api/promotions'),
        ]);
        const bData = await bRes.json();
        const cData = await cRes.json();
        const pData = await pRes.json();

        if (bData.success) {
          setBrands(bData.data);
          if (bData.data.length > 0) setForm((prev) => ({ ...prev, brand: bData.data[0]._id }));
        }
        if (cData.success) setCategories(cData.data);
        if (pData.success) setPromotions(pData.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingMeta(false);
      }
    }
    loadMeta();
  }, []);

  const handleNameChange = (e) => {
    const val = e.target.value;
    setForm((prev) => ({
      ...prev,
      name: val,
      slug: slugify(val),
      seoTitle: `${val} | PERY SPORT`,
    }));
  };

  const handleAddColorRow = () => {
    const nextIdx = colorRows.length;
    const usedNames = new Set(colorRows.map((r) => r.color.trim().toLowerCase()));
    const preset =
      COLOR_PRESETS.find((p) => !usedNames.has(p.name.toLowerCase())) ||
      COLOR_PRESETS[nextIdx % COLOR_PRESETS.length];

    const skuPrefix = buildSkuPrefix(form.slug, form.name, preset.name, nextIdx);

    setColorRows((prev) => [
      ...prev,
      {
        color: preset.name,
        colorCode: preset.code,
        sizes: '39, 40, 41, 42, 43',
        image: '',
        skuPrefix,
        price: form.salePrice || form.originalPrice,
        stock: 15,
      },
    ]);
  };

  const handleRemoveColorRow = (index) => {
    setColorRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateColorRow = (index, field, value) => {
    setColorRows((prev) => {
      const updated = [...prev];
      const nextRow = { ...updated[index], [field]: value };
      if (field === 'color') {
        nextRow.skuPrefix = buildSkuPrefix(form.slug, form.name, value, index);
      }
      updated[index] = nextRow;
      return updated;
    });
  };

  const handleUploadRowImage = async (index, file) => {
    if (!file) return;
    setUploadingRowIdx(index);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.success && data.url) {
        setColorRows((prev) => {
          const updated = [...prev];
          updated[index] = { ...updated[index], image: data.url };
          return updated;
        });
      } else {
        alert(data.message || 'Tải ảnh lên thất bại');
      }
    } catch {
      alert('Lỗi kết nối khi tải ảnh lên');
    } finally {
      setUploadingRowIdx(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.brand) {
      alert('Vui lòng điền Tên sản phẩm và chọn Thương hiệu');
      return;
    }
    if (colorRows.length === 0) {
      alert('Vui lòng bấm nút thêm ít nhất 1 màu biến thể');
      return;
    }

    const expandedVariants = [];
    const usedSkus = new Set();

    for (let i = 0; i < colorRows.length; i++) {
      const row = colorRows[i];
      const colorName = String(row.color || '').trim();
      const sizeList = parseSizes(row.sizes);

      if (!colorName) {
        alert(`Vui lòng nhập tên màu cho dòng #${i + 1}`);
        return;
      }
      if (sizeList.length === 0) {
        alert(`Vui lòng nhập ít nhất 1 size cho màu "${colorName}" (VD: 39, 40, 41, 42, 43)`);
        return;
      }

      const cleanImg = String(row.image || '').trim();
      const prefix = String(row.skuPrefix || '').trim() || buildSkuPrefix(form.slug, form.name, colorName, i);

      for (const size of sizeList) {
        let sku = `${prefix}-${size}`;
        let suffix = 2;
        while (usedSkus.has(sku)) {
          sku = `${prefix}-${size}-${suffix++}`;
        }
        usedSkus.add(sku);

        expandedVariants.push({
          color: colorName,
          colorCode: row.colorCode || '#10243A',
          size,
          sku,
          price: Number(row.price) || form.salePrice || form.originalPrice,
          originalPrice: form.originalPrice,
          stock: Math.max(0, parseInt(row.stock, 10) || 0),
          image: cleanImg,
          images: cleanImg ? [cleanImg] : [],
        });
      }
    }

    const derivedImages = Array.from(
      new Set(expandedVariants.map((v) => v.image).filter(Boolean))
    );

    setSubmitting(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          images: derivedImages,
          variants: expandedVariants,
        }),
      });

      const data = await res.json();
      if (data.success) {
        router.push('/admin/products');
      } else {
        alert(data.message || 'Lỗi khi tạo sản phẩm');
      }
    } catch {
      alert('Lỗi kết nối');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingMeta) return <div className="py-20 text-center text-xs font-bold text-slate-400">Đang tải form...</div>;

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/products" className="p-2 text-slate-500 hover:text-slate-800 bg-white rounded-xl border border-slate-200">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-2xl font-black text-[#10243A]">Thêm Sản Phẩm Mới</h1>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-extrabold px-6 py-3 rounded-xl transition-colors shadow-md disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Đang Tạo Sản Phẩm...' : 'Lưu & Xuất Bản Sản Phẩm'}
        </button>
      </div>

      {/* Basic Info */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4 text-xs">
        <h2 className="text-base font-black text-[#10243A] pb-3 border-b border-slate-100">1. Thông Tin Cơ Bản</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tên Sản Phẩm (*)</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={handleNameChange}
              placeholder="VD: Pery Runner Pro X1"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:border-[#10243A]"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Slug URL</label>
            <input
              type="text"
              required
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Thương Hiệu (*)</label>
            <select
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            >
              {brands.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Giá Gốc Niêm Yết (₫)</label>
            <input
              type="number"
              required
              value={form.originalPrice}
              onChange={(e) => setForm({ ...form, originalPrice: parseFloat(e.target.value) || 0 })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Giá Bán Thực Tế (₫)</label>
            <input
              type="number"
              required
              value={form.salePrice}
              onChange={(e) => setForm({ ...form, salePrice: parseFloat(e.target.value) || 0 })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Chương Trình Khuyến Mãi (Hot Deal)</label>
            <select
              value={form.promotion}
              onChange={(e) => setForm({ ...form, promotion: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            >
              <option value="">Không áp dụng chương trình đặc biệt</option>
              {promotions.map((p) => (
                <option key={p._id} value={p._id}>{p.name} ({p.type === 'percentage' ? `Giảm ${p.value}%` : `Giảm ${p.value}₫`})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Số Lượng Đã Bán (soldCount - Điều chỉnh thủ công)</label>
            <input
              type="number"
              value={form.soldCount}
              onChange={(e) => setForm({ ...form, soldCount: parseInt(e.target.value, 10) || 0 })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="font-bold text-slate-700 block mb-1">Danh Mục (Chọn nhiều)</label>
          <div className="flex flex-wrap gap-2 pt-1">
            {categories.map((c) => {
              const checked = form.categories.includes(c._id);
              return (
                <label
                  key={c._id}
                  className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer transition-colors ${
                    checked ? 'bg-[#10243A] text-white border-[#10243A]' : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setForm({ ...form, categories: [...form.categories, c._id] });
                      } else {
                        setForm({ ...form, categories: form.categories.filter((id) => id !== c._id) });
                      }
                    }}
                    className="hidden"
                  />
                  {c.name}
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label className="font-bold text-slate-700 block mb-1">Mô Tả Sản Phẩm</label>
          <textarea
            rows={5}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
          />
        </div>
      </div>

      {/* Compact Color Variants Section: 1 row per color, all sizes in 1 input */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-black text-[#10243A]">
              2. Biến Thể Sản Phẩm (Màu Sắc & Size)
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Mỗi hàng là 1 màu sắc: nhập danh sách size vào 1 ô (VD: 39, 40, 41, 42, 43) và tải ảnh đại diện cho màu đó.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddColorRow}
            className="bg-[#F97316] hover:bg-[#EA580C] text-white font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" /> Thêm Màu Biến Thể
          </button>
        </div>

        {colorRows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold">
                  <th className="p-3">Màu</th>
                  <th className="p-3">Size (cách nhau dấu phẩy)</th>
                  <th className="p-3">Ảnh biến thể (URL)</th>
                  <th className="p-3">Mã SKU</th>
                  <th className="p-3">Giá Bán (₫)</th>
                  <th className="p-3">Tồn Kho</th>
                  <th className="p-3 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {colorRows.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={row.colorCode || '#10243A'}
                          onChange={(e) => handleUpdateColorRow(i, 'colorCode', e.target.value)}
                          title="Chọn mã màu hiển thị"
                          className="w-7 h-7 rounded-lg border border-slate-200 bg-white p-0.5 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={row.color}
                          onChange={(e) => handleUpdateColorRow(i, 'color', e.target.value)}
                          placeholder="Tên màu"
                          className="bg-slate-50 border border-slate-200 text-xs font-bold text-[#10243A] rounded-lg p-1.5 w-28"
                        />
                      </div>
                    </td>

                    <td className="p-3">
                      <input
                        type="text"
                        value={row.sizes}
                        onChange={(e) => handleUpdateColorRow(i, 'sizes', e.target.value)}
                        placeholder="39, 40, 41, 42, 43"
                        className="bg-slate-50 border border-slate-200 text-xs font-bold rounded-lg p-1.5 w-36"
                      />
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        {row.image && (row.image.startsWith('/') || row.image.startsWith('http')) && (
                          <img
                            src={row.image}
                            alt={row.color}
                            className="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-200 shrink-0"
                          />
                        )}
                        <input
                          type="text"
                          value={row.image || ''}
                          onChange={(e) => handleUpdateColorRow(i, 'image', e.target.value)}
                          placeholder={`Ảnh đúng màu ${row.color}`}
                          className="bg-slate-50 border border-slate-200 text-xs rounded-lg p-1.5 w-40"
                        />
                        <label
                          title="Tải ảnh từ máy lên"
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                            uploadingRowIdx === i
                              ? 'bg-slate-200 text-slate-500 cursor-wait'
                              : 'bg-[#10243A] hover:bg-[#F97316] text-white cursor-pointer'
                          }`}
                        >
                          {uploadingRowIdx === i ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>{uploadingRowIdx === i ? 'Đang tải...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingRowIdx === i}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) handleUploadRowImage(i, file);
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </td>

                    <td className="p-3">
                      <input
                        type="text"
                        value={row.skuPrefix}
                        onChange={(e) => handleUpdateColorRow(i, 'skuPrefix', e.target.value)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg p-1.5 font-mono w-32"
                      />
                    </td>

                    <td className="p-3">
                      <input
                        type="number"
                        value={row.price}
                        onChange={(e) => handleUpdateColorRow(i, 'price', parseFloat(e.target.value) || 0)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg p-1.5 w-24"
                      />
                    </td>

                    <td className="p-3">
                      <input
                        type="number"
                        value={row.stock}
                        onChange={(e) => handleUpdateColorRow(i, 'stock', parseInt(e.target.value, 10) || 0)}
                        className="bg-slate-50 border border-slate-200 text-xs rounded-lg p-1.5 w-16"
                      />
                    </td>

                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveColorRow(i)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Controls & SEO */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 space-y-4 text-xs">
        <h2 className="text-base font-black text-[#10243A] pb-3 border-b border-slate-100">3. Trạng Thái & SEO</h2>

        <div className="flex gap-6">
          <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="accent-[#F97316] w-4 h-4"
            />
            Đang Kinh Doanh (Hiển thị website)
          </label>
          <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              className="accent-[#F97316] w-4 h-4"
            />
            Đánh Dấu Nổi Bật
          </label>
        </div>
      </div>
    </form>
  );
}
