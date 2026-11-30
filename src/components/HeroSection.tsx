import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CreditCard, Gift, Share2, ShieldCheck, Truck } from 'lucide-react';
import { HERO_IMAGE } from '../data/products';
import { LanguageCode, StoreSettings } from '../types/store';
import { UI_COPY } from '../utils/i18n';

interface HeroSectionProps {
  language: LanguageCode;
  storeSettings?: StoreSettings;
  onSharePromo: () => void;
  onOpenPolicy: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  language,
  storeSettings,
  onSharePromo,
  onOpenPolicy,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const copy = UI_COPY[language];
  const isEn = language === 'en';
  const kickerText = !isEn && storeSettings?.heroKickerAr?.trim() ? storeSettings.heroKickerAr : copy.heroKicker;
  const titleText = !isEn && storeSettings?.heroTitleAr?.trim() ? storeSettings.heroTitleAr : copy.heroTitle;
  const subtitleText =
    !isEn && storeSettings?.heroSubtitleAr?.trim() ? storeSettings.heroSubtitleAr : copy.heroSubtitle;
  const freeThreshold = storeSettings?.freeShippingThreshold ?? 299;

  return (
    <section
      id="top"
      className="border-b border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Editorial Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center py-4 lg:py-8">
            <p className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] tracking-wide mb-4">
              {kickerText}
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-[1.2] mb-6"
              style={{ textWrap: 'balance' }}
            >
              {titleText}
            </h1>
            <p className="text-base sm:text-lg text-[#57534E] dark:text-[#D6D3D1] leading-relaxed max-w-xl mb-8">
              {subtitleText}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
              <a
                href="#catalog"
                className="inline-flex items-center justify-center gap-2 bg-[#9A6B2F] text-white px-5 py-3 text-sm font-semibold rounded-lg hover:bg-[#825925] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]"
              >
                <span>{copy.heroPrimaryCta}</span>
                {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              </a>

              <button
                type="button"
                onClick={onSharePromo}
                className="inline-flex items-center justify-center gap-2 border border-[#E7E2D8] dark:border-[#342F2A] bg-[#F2EFE9] dark:bg-[#26221E] px-4 py-3 text-sm font-medium text-[#1C1917] dark:text-[#FAF8F5] rounded-lg hover:bg-[#E7E2D8]/70 dark:hover:bg-[#342F2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]"
              >
                <Share2 className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                <span>{copy.heroSharePromo}</span>
              </button>
            </div>
          </div>

          {/* Editorial Media Column */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#EBE6DC] dark:bg-[#26221E] min-h-[300px] lg:min-h-[460px] border border-[#E7E2D8] dark:border-[#342F2A]">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE.src}
                alt={HERO_IMAGE.alt}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#2C2520] to-[#1C1917] text-[#FAF8F5]">
                <span className="font-display text-3xl text-[#C99449] mb-2">{copy.brand}</span>
                <span className="text-sm text-[#D6D3D1]">{kickerText}</span>
              </div>
            )}
          </div>
        </div>

        {/* Full-Width 4-Column Saudi Trust & Services Strip */}
        <div className="mt-12 pt-8 border-t border-[#E7E2D8] dark:border-[#342F2A] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Multi-Method Saudi Checkout' : 'تسوق آمن ودفع متعدد'}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                {isEn ? 'Mada, Apple Pay, STC Pay & Tamara 4-pay' : 'مدى، Apple Pay، STC Pay، وتقسيط تمارا'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Fast Chilled Delivery' : 'شحن سريع لجميع المناطق'}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1 tabular-nums">
                {isEn
                  ? `Free shipping on orders over ${freeThreshold} SAR`
                  : `توصيل مجاني للطلبات فوق ${freeThreshold} ر.س`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPolicy}
            className="flex items-start gap-3 text-start group cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] group-hover:text-[#9A6B2F] transition-colors">
                {isEn ? '7-Day Exchange & Return' : 'سياسة الاستبدال والاسترجاع'}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                {isEn ? 'Official 7-day customer guarantee' : 'ضمان الاستبدال والاسترجاع خلال 7 أيام'}
              </p>
            </div>
          </button>

          <div className="flex items-start gap-3">
            <Gift className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Express Your Love With a Gift' : 'عبّر عن حبك بهدية'}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mt-1">
                {isEn ? 'Curated bundles with luxury gift presentation' : 'بكجات إهداء فاخرة تترك أثراً وذكرى تدوم'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
