'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const DEFAULT_SLIDE_IMAGES = [
  '/uploads/banner-slide-san-pham-moi.png',
  '/uploads/banner-slide-hot-deal.png',
  '/uploads/banner-slide-ban-chay.png',
  '/banneruutien.png',
];

export default function HeroBanner({ initialBanners = [] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slides = useMemo(() => {
    const activeBanner = initialBanners && initialBanners.length > 0 ? initialBanners[0] : null;
    const bannerImages = Array.isArray(activeBanner?.images) ? activeBanner.images : [];

    return [
      {
        id: 'new-arrival',
        tabLabel: 'Sản Phẩm Mới',
        bgImage: bannerImages[0] || DEFAULT_SLIDE_IMAGES[0],
        title: 'Sản Phẩm Mới PERY SPORT',
        href: '/products?sort=newest',
      },
      {
        id: 'hot-deal',
        tabLabel: 'Hot Deal',
        bgImage: bannerImages[1] || DEFAULT_SLIDE_IMAGES[1],
        title: 'Hot Deal Giảm Giá PERY SPORT',
        href: '/products?hotDeal=true&sort=discount-desc',
      },
      {
        id: 'best-seller',
        tabLabel: 'Bán Chạy',
        bgImage: bannerImages[2] || DEFAULT_SLIDE_IMAGES[2],
        title: 'Sản Phẩm Bán Chạy PERY SPORT',
        href: '/products?sort=best-selling',
      },
      {
        id: 'brand-hero',
        tabLabel: 'PERY SPORT',
        bgImage: bannerImages[3] || activeBanner?.desktopImage || DEFAULT_SLIDE_IMAGES[3],
        title: activeBanner?.title || 'PERY SPORT - Giày thể thao nam chính hãng',
        href: activeBanner?.ctaLink || activeBanner?.link || '/products',
      },
    ];
  }, [initialBanners]);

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
      <div className="relative w-full aspect-16/9 sm:aspect-21/9 max-h-[560px] flex items-center">
        <Link href={currentSlide.href} className="absolute inset-0 block">
          <img
            src={currentSlide.bgImage}
            alt={currentSlide.title}
            className="w-full h-full object-cover object-center transition-all duration-500"
          />
        </Link>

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
