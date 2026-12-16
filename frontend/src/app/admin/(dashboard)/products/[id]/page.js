'use client';

import React, { useState, useEffect, use } from 'react';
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

function groupVariantsByColor(variants, slug, name, fallbackPrice) {
  const map = new Map();
  for (const v of variants || []) {
    const colorKey = String(v.color || '').trim() || 'Mặc định';
    if (!map.has(colorKey)) {
      const firstSku = String(v.sku || '');
      const sizeSuffix = `-${v.size}`;
      const derivedPrefix =
        firstSku && firstSku.endsWith(sizeSuffix)
          ? firstSku.slice(0, -sizeSuffix.length)
          : buildSkuPrefix(slug, name, colorKey, map.size);

      map.set(colorKey, {
        color: colorKey,
        colorCode: v.colorCode || '#10243A',
        sizeList: [],
        image: v.image || '',
        extraImages: Array.isArray(v.images) ? v.images.filter(Boolean) : [],
        skuPrefix: derivedPrefix,
        price: v.price ?? fallbackPrice ?? 0,
        stock: v.stock ?? 0,
        skuBySize: {},
        stockBySize: {},
      });
    }
    const group = map.get(colorKey);
    const sz = String(v.size || '').trim();
    if (sz && !group.sizeList.includes(sz)) {
      group.sizeList.push(sz);
    }
    if (sz) {
      if (v.sku) group.skuBySize[sz] = v.sku;
      group.stockBySize[sz] = v.stock ?? group.stock;
    }
    if (!group.image && v.image) group.image = v.image;
  }

  return Array.from(map.values()).map((g) => ({
    ...g,
    sizes: g.sizeList.join(', '),
    stockEdited: false,
  }));
}

export default function EditProductPage({ params }) {
  const unwrappedParams = use(params);
  const id = unwrappedParams.id;
  const router = useRouter();

  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState(null);
  const [colorRows, setColorRows] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingRowIdx, setUploadingRowIdx] = useState(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [bRes, cRes, pRes, prodRes] = await Promise.all([
          fetch('/api/brands'),
          fetch('/api/categories'),
          fetch('/api/promotions'),
          fetch(`/api/products/${id}`),
        ]);
        const bData = await bRes.json();
        const cData = await cRes.json();
        const pData = await pRes.json();
        const prodData = await prodRes.json();

        if (bData.success) setBrands(bData.data);
        if (cData.success) setCategories(cData.data);
        if (pData.success) setPromotions(pData.data);

        if (prodData.success && prodData.data) {
          const p = prodData.data;
          setForm({
            name: p.name,
            slug: p.slug,
            brand: p.brand?._id || p.brand || '',
            categories: p.categories ? p.categories.map((c) => c._id || c) : [],
            description: p.description || '',
            images: p.images && p.images.length > 0 ? p.images : [''],
            originalPrice: p.originalPrice || 0,
            salePrice: p.salePrice || 0,
            promotion: p.promotion?._id || p.promotion || '',
            soldCount: p.soldCount || 0,
            isActive: p.isActive,
            isFeatured: p.isFeatured,
            seoTitle: p.seoTitle || '',
            seoDescription: p.seoDescription || '',
          });
          setColorRows(
            groupVariantsByColor(p.variants || [], p.slug, p.name, p.salePrice || p.originalPrice)
          );
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    if (id) loadData();
  }, [id]);

  const handleAddColorRow = () => {
    const nextIdx = colorRows.length;
    const usedNames = new Set(colorRows.map((r) => r.color.trim().toLowerCase()));
    const preset =
      COLOR_PRESETS.find((p) => !usedNames.has(p.name.toLowerCase())) ||
      COLOR_PRESETS[nextIdx % COLOR_PRESETS.length];

    const skuPrefix = buildSkuPrefix(form?.slug, form?.name, preset.name, nextIdx);

    setColorRows((prev) => [
      ...prev,
      {
        color: preset.name,
        colorCode: preset.code,
        sizes: '39, 40, 41, 42, 43',
        image: '',
        extraImages: [],
        skuPrefix,
        price: form?.salePrice || form?.originalPrice || 0,
        stock: 15,
        skuBySize: {},
        stockBySize: {},
        stockEdited: true,
      },
    ]);
  };

  const handleUpdateColorRow = (index, field, value) => {
    setColorRows((prev) => {
      const updated = [...prev];
      const nextRow = { ...updated[index], [field]: value };
      if (field === 'stock') nextRow.stockEdited = true;
      if (field === 'image') nextRow.extraImages = value ? [value] : [];
      updated[index] = nextRow;
      return updated;
    });
  };

  const handleRemoveColorRow = (index) => {
    setColorRows((prev) => prev.filter((_, i) => i !== index));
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
          updated[index] = {
            ...updated[index],
            image: data.url,
            extraImages: [data.url],
          };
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
    if (colorRows.length === 0) {
      alert('Vui lòng giữ ít nhất 1 màu biến thể cho sản phẩm');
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
        alert(`Vui lòng nhập ít nhất 1 size cho màu "${colorName}"`);
        return;
      }

      const cleanImg = String(row.image || '').trim();
      const gallery = cleanImg
        ? Array.from(new Set([cleanImg, ...(row.extraImages || []).filter(Boolean)]))
        : (row.extraImages || []).filter(Boolean);
      const prefix = String(row.skuPrefix || '').trim() || buildSkuPrefix(form.slug, form.name, colorName, i);

      for (const size of sizeList) {
        let sku = (row.skuBySize && row.skuBySize[size]) || `${prefix}-${size}`;
        let suffix = 2;
        while (usedSkus.has(sku)) {
          sku = `${prefix}-${size}-${suffix++}`;
        }
        usedSkus.add(sku);

        const stockVal = row.stockEdited
          ? Math.max(0, parseInt(row.stock, 10) || 0)
          : row.stockBySize && row.stockBySize[size] !== undefined
            ? row.stockBySize[size]
            : Math.max(0, parseInt(row.stock, 10) || 0);

        expandedVariants.push({
          color: colorName,
          colorCode: row.colorCode || '#10243A',
          size,
          sku,
          price: Number(row.price) || form.salePrice || form.originalPrice,
          originalPrice: form.originalPrice,
          stock: stockVal,
          image: cleanImg,
          images: gallery,
        });
      }
    }

    const derivedImages = Array.from(
      new Set(expandedVariants.map((v) => v.image).filter(Boolean))
    );

    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          images: derivedImages.length > 0 ? derivedImages : form.images,
          variants: expandedVariants,
        }),
      });

      const data = await res.json();
      if (data.success) {
        router.push('/admin/products');
      } else {
        alert(data.message || 'Lỗi cập nhật sản phẩm');
      }
    } catch {
      alert('Lỗi máy chủ');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !form) return <div className="py-20 text-center text-xs font-bold text-slate-400">Đang tải sản phẩm...</div>;

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl mx-auto pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/products" className="p-2 text-slate-500 hover:text-slate-800 bg-white rounded-xl border border-slate-200">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-2xl font-black text-[#10243A]">Chỉnh Sửa Sản Phẩm</h1>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-extrabold px-6 py-3 rounded-xl transition-colors shadow-md disabled:opacity-50 cursor-pointer"
        >
          {submitting ? 'Đang Cập Nhật...' : 'Lưu Thay Đổi Sản Phẩm'}
        </button>
      </div>

      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 space-y-4 text-xs">
        <h2 className="text-base font-black text-[#10243A] pb-3 border-b border-slate-100">Thông Tin Chi Tiết</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tên Sản Phẩm (*)</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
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
              <option value="">Không áp dụng khuyến mãi</option>
              {promotions.map((p) => (
                <option key={p._id} value={p._id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-bold text-slate-700 block mb-1">Số Lượng Đã Bán (soldCount)</label>
            <input
              type="number"
              value={form.soldCount}
              onChange={(e) => setForm({ ...form, soldCount: parseInt(e.target.value, 10) || 0 })}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none"
            />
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

      {/* Compact Color Rows Table */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-black text-[#10243A]">
              Danh Sách Màu & Size ({colorRows.length} màu)
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Mỗi hàng gôm toàn bộ size của 1 màu — nhấn nút cam để thêm một hàng màu mới.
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
      </div>
    </form>
  );
}
