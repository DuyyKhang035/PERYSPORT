'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Sparkles,
  TrendingUp,
  Tag,
} from 'lucide-react';
import { formatVND, withImageVersion } from '@/lib/utils';

function pickDistinctProduct(candidates = [], usedIds = new Set()) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const fresh = candidates.find((p) => p && !usedIds.has(String(p._id)));
  const chosen = fresh || candidates[0];
  if (chosen?._id) usedIds.add(String(chosen._id));
  return chosen;
}

export default function HeroBanner({
  initialBanners = [],
  newestProducts = [],
  hotDealProducts = [],
  bestSellingProducts = [],
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slides = useMemo(() => {
    const usedIds = new Set();
    const list = [];

    const newestProd = pickDistinctProduct(newestProducts, usedIds);
    const hotDealProd = pickDistinctProduct(hotDealProducts, usedIds);
    const bestSellerProd = pickDistinctProduct(bestSellingProducts, usedIds);

    // Slide 1: Sản Phẩm Mới (tên, giá, hình cụ thể)
    if (newestProd) {
      list.push({
        id: 'new-arrival',
        kind: 'product',
        tabLabel: 'Sản Phẩm Mới',
        badgeText: 'SẢN PHẨM MỚI NHẤT',
        badgeIcon: Sparkles,
        badgeClass: 'bg-sky-500/20 text-sky-300 border border-sky-400/40',
        accentTextClass: 'text-sky-400',
        primaryBtnClass: 'bg-[#F97316] hover:bg-[#EA580C] text-white',
        bgImage: '/banner-san-pham-moi.jpg',
        product: newestProd,
        subtitle: 'Thiết kế thế hệ mới — lên chân êm ái, chuẩn phong độ từng bước chạy.',
        secondaryHref: '/products?sort=newest',
        secondaryLabel: 'Xem tất cả hàng mới',
      });
    }

    // Slide 2: Hot Deal (tên, giá giảm, giá gốc, % giảm, hình cụ thể)
    if (hotDealProd) {
      const discPct = hotDealProd.discountPercentage || 0;
      list.push({
        id: 'hot-deal',
        kind: 'product',
        tabLabel: 'Hot Deal',
        badgeText: discPct > 0 ? `HOT DEAL • GIẢM SỐC ${discPct}%` : 'HOT DEAL HÔM NAY',
        badgeIcon: Flame,
        badgeClass: 'bg-[#F97316]/25 text-orange-300 border border-[#F97316]/50',
        accentTextClass: 'text-[#F97316]',
        primaryBtnClass: 'bg-[#F97316] hover:bg-[#EA580C] text-white',
        bgImage: '/banner-hot-deal.jpg',
        product: hotDealProd,
        subtitle:
          hotDealProd.promotion?.name
            ? `Chương trình ${hotDealProd.promotion.name} — ưu đãi giới hạn, săn ngay kẻo lỡ.`
            : 'Ưu đãi giảm sâu nhất tại PERY SPORT — số lượng có hạn.',
        secondaryHref: '/products?hotDeal=true&sort=discount-desc',
        secondaryLabel: 'Săn tất cả Hot Deals',
      });
    }

    // Slide 3: Bán Chạy Nhất (tên, giá, số lượng đã bán, hình cụ thể)
    if (bestSellerProd) {
      const soldCount = bestSellerProd.soldCount || 0;
      list.push({
        id: 'best-seller',
        kind: 'product',
        tabLabel: 'Bán Chạy',
        badgeText: soldCount > 0 ? `BÁN CHẠY NHẤT • ĐÃ BÁN ${soldCount} ĐÔI` : 'TOP BÁN CHẠY',
        badgeIcon: TrendingUp,
        badgeClass: 'bg-amber-500/20 text-amber-300 border border-amber-400/40',
        accentTextClass: 'text-amber-400',
        primaryBtnClass: 'bg-amber-500 hover:bg-amber-600 text-[#10243A]',
        bgImage: '/banner-ban-chay.jpg',
        product: bestSellerProd,
        subtitle: 'Mẫu giày được khách hàng PERY SPORT yêu thích và tin chọn nhiều nhất.',
        secondaryHref: '/products?sort=best-selling',
        secondaryLabel: 'Xem top bán chạy',
      });
    }

    // Slide 4: Banner thương hiệu chính (từ Admin hoặc /banneruutien.png)
    const activeBanner = initialBanners && initialBanners.length > 0 ? initialBanners[0] : null;
    list.push({
      id: 'brand-hero',
      kind: 'image',
      tabLabel: 'PERY SPORT',
      bgImage: activeBanner?.desktopImage || '/banneruutien.png',
      title: activeBanner?.title || 'PERY SPORT — Bước chạy nhẹ hơn, trải nghiệm tốt hơn',
      href: activeBanner?.link || '/products',
    });

    return list;
  }, [initialBanners, newestProducts, hotDealProducts, bestSellingProducts]);

  const totalSlides = slides.length;
  const safeIndex = totalSlides > 0 ? currentIndex % totalSlides : 0;

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  }, [totalSlides]);

  useEffect(() => {
    if (isPaused || totalSlides <= 1) return;
    const timer = setInterval(goNext, 5000);
    return () => clearInterval(timer);
  }, [isPaused, totalSlides, goNext]);

  const currentSlide = slides[safeIndex];
  if (!currentSlide) return null;

  return (
    <section
      className="relative w-full bg-[#0A1624] overflow-hidden select-none group"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="Banner nổi bật PERY SPORT"
    >
      {/* Slides Container */}
      <div className="relative min-h-[430px] md:min-h-[500px] lg:min-h-[540px] flex items-center">
        {currentSlide.kind === 'image' ? (
          <Link href={currentSlide.href} className="absolute inset-0 block">
            <img
              src={currentSlide.bgImage}
              alt={currentSlide.title}
              className="w-full h-full object-cover object-center transition-all duration-700"
            />
          </Link>
        ) : (
          <>
            {/* Studio Background Image from frontend/public */}
            <div className="absolute inset-0 z-0">
              <img
                src={currentSlide.bgImage}
                alt={currentSlide.tabLabel}
                className="w-full h-full object-cover object-center transition-opacity duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#081320]/90 via-[#081320]/60 to-transparent" />
            </div>

            {/* Product Content Overlay */}
            {(() => {
              const prod = currentSlide.product;
              const BadgeIcon = currentSlide.badgeIcon;
              const productImg =
                prod.images && prod.images.length > 0
                  ? withImageVersion(prod.images[0])
                  : '';
              const finalPrice = prod.finalPrice || prod.salePrice || prod.originalPrice || 0;
              const originalPrice = prod.originalPrice || 0;
              const hasDiscount = (prod.discountPercentage || 0) > 0 && originalPrice > finalPrice;

              return (
                <div className="relative z-10 max-w-7xl mx-auto w-full px-6 sm:px-10 lg:px-14 py-12 pb-20 md:py-14 md:pb-20">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    {/* Left: Product Details (Badge, Brand, Name, Price, Actions) */}
                    <div className="lg:col-span-6 space-y-5 text-white">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-3.5 py-1.5 rounded-full backdrop-blur-xs ${currentSlide.badgeClass}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5 shrink-0" />
                          {currentSlide.badgeText}
                        </span>
                        {prod.brand?.name && (
                          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300 bg-white/10 px-3 py-1.5 rounded-full">
                            {prod.brand.name}
                          </span>
                        )}
                      </div>

                      <div>
                        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-tight">
                          {prod.name}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-300 mt-3 max-w-lg leading-relaxed">
                          {currentSlide.subtitle}
                        </p>
                      </div>

                      {/* Concrete Live Price Box */}
                      <div className="inline-flex flex-wrap items-baseline gap-3 bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl px-5 py-3.5">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block">
                            Giá ưu đãi
                          </span>
                          <span className={`text-2xl sm:text-3xl font-black ${currentSlide.accentTextClass}`}>
                            {formatVND(finalPrice)}
                          </span>
                        </div>
                        {hasDiscount && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-slate-400 line-through font-semibold">
                              {formatVND(originalPrice)}
                            </span>
                            <span className="bg-[#F97316] text-white text-[11px] font-black px-2 py-0.5 rounded-full flex items-center gap-0.5">
                              <Tag className="w-3 h-3" /> -{prod.discountPercentage}%
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                          href={`/products/${prod.slug}`}
                          className={`inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider px-6 py-3.5 rounded-xl shadow-lg transition-all ${currentSlide.primaryBtnClass}`}
                        >
                          Xem & Mua Ngay <ArrowRight className="w-4 h-4" />
                        </Link>
                        <Link
                          href={currentSlide.secondaryHref}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/20 px-5 py-3.5 rounded-xl backdrop-blur-xs transition-colors"
                        >
                          {currentSlide.secondaryLabel}
                        </Link>
                      </div>
                    </div>

                    {/* Right: Floating Transparent Product Shoe on Illuminated Stage */}
                    <div className="lg:col-span-6 flex items-center justify-center">
                      <Link
                        href={`/products/${prod.slug}`}
                        className="relative w-full max-w-md lg:max-w-lg aspect-4/3 flex items-center justify-center group/shoe"
                        aria-label={`Xem sản phẩm ${prod.name}`}
                      >
                        {productImg && (
                          <img
                            src={productImg}
                            alt={prod.name}
                            className="w-full h-full object-contain drop-shadow-[0_24px_30px_rgba(0,0,0,0.65)] transition-transform duration-500 group-hover/shoe:scale-105 group-hover/shoe:-rotate-2"
                          />
                        )}
                        {hasDiscount && (
                          <span className="absolute top-2 right-2 sm:top-4 sm:right-4 bg-[#F97316] text-white text-xs font-black px-3 py-1.5 rounded-full shadow-xl">
                            -{prod.discountPercentage}%
                          </span>
                        )}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })()}
          </>
        )}

        {/* Prev / Next Arrow Buttons */}
        {totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Slide trước"
              className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-[#F97316] text-white border border-white/15 backdrop-blur-xs flex items-center justify-center transition-all cursor-pointer opacity-80 group-hover:opacity-100"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Slide tiếp theo"
              className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-[#F97316] text-white border border-white/15 backdrop-blur-xs flex items-center justify-center transition-all cursor-pointer opacity-80 group-hover:opacity-100"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Bottom Slide Switcher Pills */}
        {totalSlides > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/45 backdrop-blur-md border border-white/15 px-2.5 py-1.5 rounded-full max-w-[calc(100vw-2rem)] overflow-x-auto">
            {slides.map((slide, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#F97316] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {slide.tabLabel}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
