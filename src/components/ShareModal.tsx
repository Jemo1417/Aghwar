import React, { useMemo, useState } from 'react';
import { Check, Copy, Share2, X } from 'lucide-react';
import { LanguageCode, Product } from '../types/store';
import { buildShareLinks } from '../utils/i18n';

interface ShareModalProps {
  open: boolean;
  product: Product | null;
  language: LanguageCode;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  product,
  language,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const title = product
    ? product.name
    : language === 'en'
    ? 'Aghwar Oud — Exclusive Aged Oud & Luxury Incense'
    : 'تشكيلة أغوار للعود — شحن مجاني للطلبات فوق 299 ر.س';

  const links = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.href : 'https://aghwaroud.sa';
    return buildShareLinks(base, title, product?.slug);
  }, [title, product?.slug]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(links.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: product ? product.subtitle : 'اكتشف أجود أنواع دهن العود المعتق والبخور الفاخر',
          url: links.url,
        });
      } catch {
        // User dismissed native share sheet
      }
    }
  };

  const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <h2 id="share-modal-title" className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {language === 'en' ? 'Share with Friends' : 'مشاركة المنتج والعرض'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'en' ? 'Close share dialog' : 'إغلاق نافذة المشاركة'}
            className="p-1.5 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-3.5">
            <p className="text-xs text-[#9A6B2F] dark:text-[#C99449] font-medium">
              {product ? product.categoryLabel : language === 'en' ? 'Store Promotion' : 'عرض المتجر'}
            </p>
            <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] mt-0.5">{title}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={links.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] transition-colors"
            >
              <span>WhatsApp</span>
            </a>
            <a
              href={links.twitter}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] transition-colors"
            >
              <span>X (Twitter)</span>
            </a>
            <a
              href={links.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] transition-colors"
            >
              <span>Telegram</span>
            </a>
            <a
              href={links.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] transition-colors"
            >
              <span>Facebook</span>
            </a>
          </div>

          <div className="space-y-2">
            <label htmlFor="share-link-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1]">
              {language === 'en' ? 'Direct Share Link' : 'الرابط المباشر'}
            </label>
            <div className="flex gap-2">
              <input
                id="share-link-input"
                type="text"
                readOnly
                dir="ltr"
                value={links.url}
                className="flex-1 font-mono text-xs bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-[#1C1917] dark:text-[#FAF8F5]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1917] dark:bg-[#9A6B2F] text-white text-xs font-medium hover:opacity-90 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (language === 'en' ? 'Copied' : 'تم النسخ') : (language === 'en' ? 'Copy' : 'نسخ')}</span>
              </button>
            </div>
          </div>

          {supportsNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{language === 'en' ? 'Share via Device Apps' : 'المشاركة عبر تطبيقات الجهاز'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
