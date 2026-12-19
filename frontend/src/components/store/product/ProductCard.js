'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingBag, Star } from 'lucide-react';
import { formatVND, withImageVersion } from '@/lib/utils';
import { useCart } from '@/lib/cart-context';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();

  const brandName = product.brand?.name || 'PERY SPORT';
  const imgUrl = product.images && product.images.length > 0 ? withImageVersion(product.images[0]) : 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80';
  
  const hasDiscount = product.discountPercentage > 0;
  const originalPrice = product.originalPrice;
  const finalPrice = product.finalPrice || product.salePrice || originalPrice;

  const firstVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;

  const handleQuickBuy = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (firstVariant) {
      try {
        addToCart(product, firstVariant.color, firstVariant.size, 1);
      } catch (err) {
        alert(err.message);
      }
    } else {
      window.location.href = `/products/${product.slug}`;
    }
  };

  return (
    <div className="group bg-white rounded-xl border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all duration-200 flex flex-col h-full overflow-hidden relative">
      
      {/* Discount Badge */}
      {hasDiscount && (
        <div className="absolute top-2.5 left-2.5 z-10 bg-[#F97316] text-white text-[11px] font-bold px-2 py-0.5 rounded-md">
          -{product.discountPercentage}%
        </div>
      )}

      {/* Featured Badge */}
      {product.isFeatured && !hasDiscount && (
        <div className="absolute top-2.5 left-2.5 z-10 bg-[#10243A] text-white text-[11px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">
          <Star className="w-3 h-3 text-[#F97316] fill-[#F97316]" /> Nổi bật
        </div>
      )}

      {/* Product Image */}
      <Link href={`/products/${product.slug}`} className="block relative aspect-4/3 bg-[#F6F7F9] overflow-hidden p-3">
        <img
          src={imgUrl}
          alt={product.name}
          className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
      </Link>

      {/* Product Information */}
      <div className="p-4 flex flex-col flex-1 justify-between">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
            {brandName}
          </span>
          <Link href={`/products/${product.slug}`} className="block">
            <h3 className="text-sm font-bold text-[#10243A] group-hover:text-[#F97316] transition-colors line-clamp-2 leading-snug">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-3">
          {/* Price Area */}
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-extrabold text-[#10243A]">
              {formatVND(finalPrice)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through">
                {formatVND(originalPrice)}
              </span>
            )}
          </div>

          {/* Sold count preview */}
          {product.soldCount > 0 && (
            <p className="text-[11px] text-slate-500 mt-1">
              Đã bán: <strong className="text-slate-700">{product.soldCount}</strong> đôi
            </p>
          )}

          {/* Action Button */}
          <div className="mt-3.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleQuickBuy}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#10243A] hover:bg-[#F97316] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" /> Thêm vào giỏ
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
