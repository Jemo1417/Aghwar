import React from 'react';
import { ArrowLeft, ArrowRight, Gift, MessageCircle, Quote, Star } from 'lucide-react';
import { CUSTOMER_REVIEWS, STORE_METADATA } from '../data/products';
import { LanguageCode } from '../types/store';

interface ReviewsAndGiftSectionProps {
  language: LanguageCode;
  onExploreBundles: () => void;
}

export const ReviewsAndGiftSection: React.FC<ReviewsAndGiftSectionProps> = ({
  language,
  onExploreBundles,
}) => {
  const isEn = language === 'en';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-14">
      {/* Original Store Gift Banner ("عبر عن حبك بهدية") */}
      <div className="rounded-2xl border border-[#E7E2D8] dark:border-[#342F2A] bg-gradient-to-br from-[#F4EFE6] to-[#FAF8F5] dark:from-[#24201C] dark:to-[#1A1714] p-7 sm:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449]">
            <Gift className="w-4 h-4" />
            <span>{isEn ? 'Luxury Oud Gifting' : 'إهداءات أغوار العود'}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Express Your Love With a Gift' : 'عبّر عن حبك بهدية'}
          </h2>
          <p className="text-sm sm:text-base text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
            {isEn
              ? 'Give someone special a curated agarwood bundle that expresses your care and leaves a lasting impression.'
              : 'قدّم لمن تحب هدية تعبّر عن مشاعرك وتترك أثراً إيجابياً وذكرى تدوم — اختر من بكجات العود المختارة والمباخر الملكية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onExploreBundles}
            className="inline-flex items-center gap-2 bg-[#9A6B2F] text-white px-5 py-3 rounded-xl text-sm font-semibold hover:bg-[#825925] transition-colors cursor-pointer"
          >
            <span>{isEn ? 'Shop Gift Bundles' : 'تصفح بكجات الإهداء'}</span>
            {isEn ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          </button>

          <a
            href={STORE_METADATA.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] px-4 py-3 rounded-xl text-sm font-medium hover:border-[#9A6B2F] transition-colors"
          >
            <MessageCircle className="w-4 h-4 text-[#25D366]" />
            <span>{isEn ? 'Order via WhatsApp' : 'استشارة واتساب'}</span>
          </a>
        </div>
      </div>

      {/* Original Store Customer Reviews ("آراء العملاء") */}
      <div>
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] mb-1.5">
              {isEn ? 'Verified Store Reviews' : 'تجارب موثقة من متجرنا'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Customer Reviews' : 'آراء العملاء'}
            </h2>
          </div>
          <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">
            {isEn
              ? `Licensed Saudi Store · ${STORE_METADATA.freelanceCert}`
              : `موثق بوثيقة العمل الحر ${STORE_METADATA.freelanceCert}`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CUSTOMER_REVIEWS.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#1E1B18] p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: review.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-[#C99449] text-[#C99449]"
                      />
                    ))}
                  </div>
                  <Quote className="w-4 h-4 text-[#D6D3D1] dark:text-[#44403C]" />
                </div>
                <p className="text-sm text-[#1C1917] dark:text-[#FAF8F5] leading-relaxed">
                  {isEn ? review.commentEn : review.comment}
                </p>
              </div>
              <p className="text-xs font-semibold text-[#78716C] dark:text-[#A8A29E] pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A]">
                {review.author}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
