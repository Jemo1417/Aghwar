import React, { useState } from 'react';
import { Megaphone, Share2, Sparkles, Copy, Check, Send, Globe } from 'lucide-react';
import { LanguageCode, StoreSettings } from '../types/store';

interface SellerMarketingTabProps {
  storeSettings: StoreSettings;
  language: LanguageCode;
}

const CAMPAIGN_TEMPLATES = [
  {
    id: 'bulk-discount',
    titleAr: 'عروض خصومات الكميات التلقائية',
    titleEn: 'Bulk Volume Discount Campaign',
    copyAr: '🪵✨ عرض لفترة محدودة في متجر أغوار العود: استمتع بخصم تصاعدي تلقائي عند الدفع! اشترِ عبوتين واحصل على خصم 10%، أو 3 عبوات فأكثر بخصم 15%. اطلب طيبك الأصيل الآن بضغطة زر وشحن مجاني للطلبات فوق 299 ر.س:',
  },
  {
    id: 'natural-oud',
    titleAr: 'حملة العود الطبيعي المعتق الفاخر',
    titleEn: 'Natural Aged Oud Campaign',
    copyAr: '🌿 من قلب الأغوار الإندونيسية النائية، نكشف لك سر الطيب الأصيل. كسر عود نقية وغزيرة الدهن تليق بمقامك وتثبت حضورك طوال اليوم. اطلب الآن من أغوار العود:',
  },
  {
    id: 'whatsapp-direct',
    titleAr: 'رسالة واتساب ترويجية للعملاء',
    titleEn: 'WhatsApp Direct Promo Message',
    copyAr: 'مرحباً بك صديق المتجر 🌟 وصلتنا حديثاً تشكيلة نادرة من العود المروكي الفاخر ودهن العود المعتق. هل تحب نرسل لك كتالوج الأسعار الخاص أو نساعدك في اختيار هديتك؟',
  },
];

export const SellerMarketingTab: React.FC<SellerMarketingTabProps> = ({ storeSettings, language }) => {
  const isEn = language === 'en';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const storeUrl = typeof window !== 'undefined' ? window.location.origin : 'https://aghwar-oud.pages.dev';

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(`${text}\n${storeUrl}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="space-y-6" data-testid="seller-marketing-tab">
      <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
          <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Marketing & Social Media Campaign Hub' : 'مركز الإعلانات والتسويق عبر وسائل التواصل الاجتماعي'}
          </h3>
        </div>
      </div>

      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#9A6B2F]" />
          <h4 className="font-bold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Ready-to-Use Ad Copy Templates for Snapchat & Instagram' : 'نماذج النصوص الإعلانية الجاهزة لسناب شات وانستغرام وتويتر'}
          </h4>
        </div>
        <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
          قم بنسخ النصوص الإعلانية الجاهزة أدناه ومشاركتها مباشرة في حملاتك التسويقية عبر منصات التواصل الاجتماعي مع رابط المتجر التلقائي.
        </p>

        <div className="space-y-4 pt-2">
          {CAMPAIGN_TEMPLATES.map((tmpl) => (
            <div
              key={tmpl.id}
              className="rounded-xl bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h5 className="font-bold text-xs text-[#1C1917] dark:text-[#FAF8F5]">
                  {isEn ? tmpl.titleEn : tmpl.titleAr}
                </h5>
                <button
                  type="button"
                  onClick={() => handleCopy(tmpl.copyAr, tmpl.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9A6B2F] text-white text-[11px] font-semibold hover:bg-[#825925] cursor-pointer"
                >
                  {copiedId === tmpl.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === tmpl.id ? 'تم النسخ بنجاح' : 'نسخ النص والرابط'}</span>
                </button>
              </div>

              <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] bg-white dark:bg-[#26221E] p-3 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] leading-relaxed">
                {tmpl.copyAr}
                <span className="block mt-2 font-mono text-[11px] text-[#9A6B2F]" dir="ltr">{storeUrl}</span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
