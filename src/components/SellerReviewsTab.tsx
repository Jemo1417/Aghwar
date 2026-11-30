import React, { useMemo, useState } from 'react';
import { MessageSquare, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { LanguageCode, Product } from '../types/store';
import { collectAllProductReviews } from '../utils/sellerManagement';

interface SellerReviewsTabProps {
  products: Product[];
  language: LanguageCode;
  savingKey: string | null;
  onDeleteReview: (productId: string, reviewId: string) => Promise<void>;
}

export const SellerReviewsTab: React.FC<SellerReviewsTabProps> = ({
  products,
  language,
  savingKey,
  onDeleteReview,
}) => {
  const isEn = language === 'en';
  const [ratingFilter, setRatingFilter] = useState<'all' | '5' | 'low'>('all');

  const allReviews = useMemo(() => collectAllProductReviews(products), [products]);

  const filtered = useMemo(() => {
    if (ratingFilter === '5') return allReviews.filter((r) => r.rating === 5);
    if (ratingFilter === 'low') return allReviews.filter((r) => r.rating <= 3);
    return allReviews;
  }, [allReviews, ratingFilter]);

  const avgRating = useMemo(() => {
    if (allReviews.length > 0) {
      return Number(
        (allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length).toFixed(1)
      );
    }
    const avg =
      products.reduce((s, p) => s + (p.rating || 5), 0) / Math.max(1, products.length);
    return Number(avg.toFixed(1));
  }, [allReviews, products]);

  return (
    <div className="space-y-4" data-testid="seller-reviews-tab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Customer Reviews Moderation' : 'إدارة تقييمات ومراجعات العملاء'}
          </h3>
          <p className="text-xs text-[#78716C] dark:text-[#A8A29E] tabular-nums">
            {isEn
              ? `Average rating ${avgRating}/5 · ${allReviews.length} written customer reviews`
              : `متوسط تقييم المتجر ${avgRating} من 5 · ${allReviews.length} مراجعة مكتوبة من العملاء`}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2EFE9] dark:bg-[#141210]">
          <button
            type="button"
            onClick={() => setRatingFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
              ratingFilter === 'all'
                ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            {isEn ? `All (${allReviews.length})` : `الكل (${allReviews.length})`}
          </button>
          <button
            type="button"
            onClick={() => setRatingFilter('5')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
              ratingFilter === '5'
                ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            {isEn ? '5 Stars' : '5 نجوم'}
          </button>
          <button
            type="button"
            onClick={() => setRatingFilter('low')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
              ratingFilter === 'low'
                ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                : 'text-[#57534E] dark:text-[#A8A29E]'
            }`}
          >
            {isEn ? '1-3 Stars' : 'تحتاج متابعة (1-3 نجوم)'}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-8 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-[#9A6B2F]/60 mx-auto" />
          <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'No written customer reviews match this filter' : 'لا توجد مراجعات مكتوبة مطابقة حالياً'}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
            {isEn
              ? 'Customer reviews submitted from product pages will appear here for moderation.'
              : 'أي تقييم بالنجوم يتركه العميل من نافذة المنتج سيظهر هنا لإدارته أو متابعته.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
          {filtered.map((rev) => {
            const busyKey = `rev-${rev.productId}-${rev.id}`;
            return (
              <div key={rev.id} className="p-4 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <img
                    src={rev.productImage}
                    alt={rev.productName}
                    className="w-11 h-11 rounded-lg object-cover border border-[#E7E2D8] dark:border-[#342F2A] shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {rev.productName}
                      </span>
                      <span aria-hidden="true" className="text-[#78716C]">·</span>
                      <span className="inline-flex items-center gap-0.5 text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < rev.rating ? 'fill-current' : 'text-[#D6D3D1] dark:text-[#44403C]'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                      {rev.comment}
                    </p>
                    <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] flex flex-wrap items-center gap-2 tabular-nums">
                      <span>{rev.userName}</span>
                      {rev.verifiedPurchase && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{isEn ? 'Verified Buyer' : 'مشتري موثق'}</span>
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{new Date(rev.createdAt).toLocaleDateString('ar-SA')}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={savingKey === busyKey}
                  onClick={() => void onDeleteReview(rev.productId, rev.id)}
                  aria-label={isEn ? `Delete review by ${rev.userName}` : `حذف تقييم ${rev.userName}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs text-[#78716C] hover:text-red-600 hover:border-red-300 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Delete' : 'حذف'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
