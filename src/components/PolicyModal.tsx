import React from 'react';
import { FileCheck2, ShieldCheck, X } from 'lucide-react';
import { EXCHANGE_RETURN_POLICY, STORE_METADATA } from '../data/products';
import { LanguageCode } from '../types/store';

interface PolicyModalProps {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
}

export const PolicyModal: React.FC<PolicyModalProps> = ({ open, language, onClose }) => {
  if (!open) return null;
  const isEn = language === 'en';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
            <div>
              <h2 id="policy-modal-title" className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? EXCHANGE_RETURN_POLICY.titleEn : EXCHANGE_RETURN_POLICY.titleAr}
              </h2>
              <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                {isEn
                  ? 'Official 7-day Saudi consumer protection terms'
                  : 'الضمان الرسمي للمتجر خلال 7 أيام من تاريخ الاستلام'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close policy dialog' : 'إغلاق سياسة الاستبدال والاسترجاع'}
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-sm leading-relaxed text-[#44403C] dark:text-[#D6D3D1]">
          {isEn ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-4 space-y-2">
                <h3 className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">Exchange Policy (7 Days)</h3>
                <p className="text-xs">
                  Customers may exchange eligible products within 7 days of delivery provided the item remains unused and in its original sealed condition. Return/exchange shipping applies unless the product arrived defective or incorrect.
                </p>
              </div>
              <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-4 space-y-2">
                <h3 className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">Return Policy (7 Days)</h3>
                <p className="text-xs">
                  Customers may cancel and return eligible unused items within 7 days of delivery. Custom made-to-order natural oud batches are excluded unless defective or non-conforming.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-5 space-y-3">
                <h3 className="font-bold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                  {EXCHANGE_RETURN_POLICY.exchangeTitleAr}
                </h3>
                {EXCHANGE_RETURN_POLICY.exchangeRulesAr.map((rule) => (
                  <p key={rule} className="text-xs sm:text-sm">
                    {rule}
                  </p>
                ))}
                <p className="font-semibold text-xs text-[#9A6B2F] dark:text-[#C99449] pt-2">
                  لا يحق للمستهلك استبدال المنتج في الحالات التالية:
                </p>
                <ul className="space-y-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {EXCHANGE_RETURN_POLICY.exchangeExceptionsAr.map((ex) => (
                    <li key={ex}>{ex}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-5 space-y-3">
                <h3 className="font-bold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                  {EXCHANGE_RETURN_POLICY.returnTitleAr}
                </h3>
                {EXCHANGE_RETURN_POLICY.returnRulesAr.map((rule) => (
                  <p key={rule} className="text-xs sm:text-sm">
                    {rule}
                  </p>
                ))}
                <p className="font-semibold text-xs text-[#9A6B2F] dark:text-[#C99449] pt-2">
                  لا يحق للمستهلك استرجاع المنتج في الحالات التالية:
                </p>
                <ul className="space-y-1.5 text-xs text-[#57534E] dark:text-[#A8A29E]">
                  {EXCHANGE_RETURN_POLICY.exchangeExceptionsAr.map((ex) => (
                    <li key={ex}>{ex}</li>
                  ))}
                </ul>
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E2D8] dark:border-[#342F2A] text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#9A6B2F]" />
              {isEn
                ? `Freelance Document: ${STORE_METADATA.freelanceCert}`
                : `وثيقة العمل الحر: ${STORE_METADATA.freelanceCert}`}
            </span>
            <a
              href={STORE_METADATA.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="font-mono font-medium text-[#9A6B2F] dark:text-[#C99449] hover:underline"
            >
              WhatsApp: {STORE_METADATA.whatsappPhone}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
