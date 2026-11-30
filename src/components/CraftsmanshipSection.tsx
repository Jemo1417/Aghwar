import React from 'react';
import { BellRing } from 'lucide-react';
import { LanguageCode } from '../types/store';

interface CraftsmanshipSectionProps {
  language: LanguageCode;
  onOpenNotifications: () => void;
}

export const CraftsmanshipSection: React.FC<CraftsmanshipSectionProps> = ({
  language,
  onOpenNotifications,
}) => {
  const isEn = language === 'en';

  return (
    <section
      id="craftsmanship"
      className="bg-[#1C1917] dark:bg-[#0D0B0A] text-[#FAF8F5] py-16 lg:py-20 border-t border-[#E7E2D8] dark:border-[#342F2A]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#C99449] mb-3">
              {isEn ? 'Aghwar Oud Standards' : 'معايير أغوار للعود'}
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold leading-snug mb-5"
              style={{ textWrap: 'balance' }}
            >
              {isEn
                ? 'Carefully Sourced From Origin, Built for Instant Commerce'
                : 'انتقاء دقيق من المصدر، وتقنية تسوق سلسة'}
            </h2>
            <p className="text-sm sm:text-base text-[#D6D3D1] leading-relaxed">
              {isEn
                ? 'Every batch of oud chips and aged oil is verified for purity, paired with Saudi multi-method checkout, live order tracking, and instant alerts.'
                : 'نختبر كل شحنة عود ودهن عود مخبرياً وميدانياً لضمان الخلو من الشوائب والخلط، مع توفير تجربة شراء فورية تدعم جميع بوابات الدفع السعودية وإشعارات التحديث المباشر.'}
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
              <span className="text-xs font-mono text-[#C99449]">01</span>
              <h3 className="text-base font-semibold mt-2 mb-2">
                {isEn ? 'Pure Distillation & Aging' : 'أصالة التقطير والتعتيق'}
              </h3>
              <p className="text-xs text-[#D6D3D1] leading-relaxed">
                {isEn
                  ? 'Unblended oud oils aged in glass vessels for lasting projection and clean dry-down.'
                  : 'أدهان عود صافية معتقة لفترات طويلة في قوارير زجاجية تحافظ على نقاء الرائحة وثباتها.'}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-6">
              <span className="text-xs font-mono text-[#C99449]">02</span>
              <h3 className="text-base font-semibold mt-2 mb-2">
                {isEn ? 'Instant Live Alerts' : 'تنبيهات لحظية للعميل'}
              </h3>
              <p className="text-xs text-[#D6D3D1] leading-relaxed">
                {isEn
                  ? 'Live confirmation, preparation, and shipping alerts plus rare stock notifications.'
                  : 'متابعة مباشرة لتأكيد الطلب، التغليف، والشحن، وتنبيهات فور توفر الأصناف النادرة.'}
              </p>
              <button
                type="button"
                onClick={onOpenNotifications}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#E6C68E] hover:underline cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>{isEn ? 'Manage Alerts' : 'إدارة التنبيهات'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
