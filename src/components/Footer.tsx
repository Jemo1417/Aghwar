import React from 'react';
import { MessageCircle } from 'lucide-react';
import { STORE_METADATA } from '../data/products';
import { LanguageCode, PaymentMethodId, StoreSettings } from '../types/store';

interface FooterProps {
  language: LanguageCode;
  storeSettings?: StoreSettings;
  onOpenTracking: () => void;
  onOpenSellerPortal: () => void;
  onOpenNotifications: () => void;
  onShareStore: () => void;
  onOpenPolicy: () => void;
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethodId, string> = {
  [PaymentMethodId.MADA]: 'مدى (Mada)',
  [PaymentMethodId.APPLE_PAY]: 'Apple Pay',
  [PaymentMethodId.STC_PAY]: 'STC Pay',
  [PaymentMethodId.TAMARA]: 'تمارا (4 دفعات)',
  [PaymentMethodId.CREDIT_CARD]: 'Visa · Mastercard',
  [PaymentMethodId.BANK_TRANSFER]: 'التحويل البنكي',
  [PaymentMethodId.COD]: 'الدفع عند الاستلام',
};

export const Footer: React.FC<FooterProps> = ({
  language,
  storeSettings,
  onOpenTracking,
  onOpenSellerPortal,
  onOpenNotifications,
  onShareStore,
  onOpenPolicy,
}) => {
  const isEn = language === 'en';
  const brandName = isEn
    ? storeSettings?.storeNameEn?.trim() || STORE_METADATA.brandEn
    : storeSettings?.storeNameAr?.trim() || STORE_METADATA.brandAr;
  const freelanceCert = storeSettings?.freelanceCert?.trim() || STORE_METADATA.freelanceCert;
  const whatsappPhone = storeSettings?.whatsappNumber?.trim() || STORE_METADATA.whatsappPhone;
  const whatsappDigits = whatsappPhone.replace(/\D/g, '');
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}` : STORE_METADATA.whatsappUrl;
  const enabledPayments =
    storeSettings?.enabledPaymentMethods && storeSettings.enabledPaymentMethods.length > 0
      ? storeSettings.enabledPaymentMethods.map((m) => PAYMENT_METHOD_LABELS[m] || m).join(' · ')
      : 'مدى (Mada) · Apple Pay · STC Pay · تمارا (4 دفعات) · Visa · Mastercard · الدفع عند الاستلام';

  return (
    <footer className="bg-[#FAF8F5] dark:bg-[#141210] border-t border-[#E7E2D8] dark:border-[#342F2A] py-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#E7E2D8] dark:border-[#342F2A]">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <img
                src={STORE_METADATA.logo}
                alt={brandName}
                className="w-8 h-8 rounded-lg object-cover border border-[#E7E2D8] dark:border-[#342F2A]"
              />
              <span className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {brandName}
              </span>
            </div>
            <p className="text-sm text-[#57534E] dark:text-[#D6D3D1] mt-3 leading-relaxed max-w-md">
              {isEn ? STORE_METADATA.bioEn : STORE_METADATA.bioAr}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#78716C] dark:text-[#A8A29E]">
              <span>
                {isEn
                  ? `Freelance Cert: ${freelanceCert}`
                  : `وثيقة العمل الحر: ${freelanceCert}`}
              </span>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#9A6B2F]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                <span dir="ltr">{whatsappPhone}</span>
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-sm">
            <h3 className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] mb-3">
              {isEn ? 'Store Services & Policies' : 'روابط مهمة وخدمات العملاء'}
            </h3>
            <button
              type="button"
              onClick={onOpenPolicy}
              className="block text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Exchange & Return Policy' : 'سياسة الاستبدال والاسترجاع'}
            </button>
            <button
              type="button"
              onClick={onOpenTracking}
              className="block text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Track Order Status' : 'تتبع حالة الطلب'}
            </button>
            <button
              type="button"
              onClick={onOpenSellerPortal}
              className="block text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Seller Inventory & Orders' : 'لوحة البائع والمخزون'}
            </button>
            <button
              type="button"
              onClick={onOpenNotifications}
              className="block text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Instant Alert Preferences' : 'إعدادات التنبيهات اللحظية'}
            </button>
            <button
              type="button"
              onClick={onShareStore}
              className="block text-[#57534E] dark:text-[#D6D3D1] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
            >
              {isEn ? 'Share Store Link' : 'مشاركة رابط المتجر'}
            </button>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <h3 className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] mb-3">
              {isEn ? 'Accepted Payment Methods' : 'وسائل الدفع المعتمدة'}
            </h3>
            <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
              {enabledPayments}
            </p>
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E] pt-1">
              {isEn ? `Freelance Document: ${freelanceCert}` : `وثيقة العمل الحر: ${freelanceCert}`}
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#78716C] dark:text-[#A8A29E]">
          <p>
            © {new Date().getFullYear()} {brandName} — {isEn ? 'All rights reserved' : 'جميع الحقوق محفوظة'}
          </p>
          <p>
            {isEn
              ? 'Built for Saudi e-commerce on Cloudflare Pages & D1'
              : 'متجر ويب متكامل يعمل على Cloudflare Pages و D1'}
          </p>
        </div>
      </div>
    </footer>
  );
};
