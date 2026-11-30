import React, { useEffect, useState } from 'react';
import { BellRing, CreditCard, Globe, Save, Send, Store, Truck } from 'lucide-react';
import { LanguageCode, NotificationType, PaymentMethodId, StoreSettings } from '../types/store';
import { ALL_PAYMENT_METHODS } from '../utils/sellerManagement';

interface SellerStoreSettingsTabProps {
  settings: StoreSettings;
  language: LanguageCode;
  saving: boolean;
  onSaveSettings: (next: StoreSettings) => Promise<void>;
  onSendLiveBroadcast: (payload: {
    type: NotificationType;
    title: string;
    message: string;
  }) => Promise<void>;
}

const PAYMENT_LABELS: Record<PaymentMethodId, { ar: string; en: string }> = {
  [PaymentMethodId.MADA]: { ar: 'بطاقة مدى (Mada)', en: 'Mada Card' },
  [PaymentMethodId.APPLE_PAY]: { ar: 'Apple Pay', en: 'Apple Pay' },
  [PaymentMethodId.STC_PAY]: { ar: 'STC Pay', en: 'STC Pay' },
  [PaymentMethodId.TAMARA]: { ar: 'تمارا — 4 دفعات', en: 'Tamara 4 Installments' },
  [PaymentMethodId.CREDIT_CARD]: { ar: 'Visa / Mastercard', en: 'Credit Card' },
  [PaymentMethodId.BANK_TRANSFER]: { ar: 'التحويل البنكي المباشر (IBAN)', en: 'Direct Bank Transfer' },
  [PaymentMethodId.COD]: { ar: 'الدفع عند الاستلام', en: 'Cash on Delivery' },
};

export const SellerStoreSettingsTab: React.FC<SellerStoreSettingsTabProps> = ({
  settings,
  language,
  saving,
  onSaveSettings,
  onSendLiveBroadcast,
}) => {
  const isEn = language === 'en';
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastType, setBroadcastType] = useState<NotificationType>(NotificationType.OFFER);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const togglePaymentMethod = (method: PaymentMethodId) => {
    setDraft((prev) => {
      const exists = prev.enabledPaymentMethods.includes(method);
      if (exists && prev.enabledPaymentMethods.length <= 1) {
        return prev;
      }
      return {
        ...prev,
        enabledPaymentMethods: exists
          ? prev.enabledPaymentMethods.filter((m) => m !== method)
          : [...prev.enabledPaymentMethods, method],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings(draft);
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
    setSendingBroadcast(true);
    try {
      await onSendLiveBroadcast({
        type: broadcastType,
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
      });
      setBroadcastTitle('');
      setBroadcastMessage('');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="seller-settings-tab">
      <form onSubmit={handleSave} className="space-y-5">
        {/* Store Identity & Announcement */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Storefront Identity & Hero Content' : 'هوية المتجر ونصوص الواجهة الرئيسية'}
              </h3>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.storeOpen}
                onChange={(e) => setDraft((p) => ({ ...p, storeOpen: e.target.checked }))}
                className="accent-[#9A6B2F]"
              />
              <span>{isEn ? 'Store Open for Orders' : 'المتجر مفتوح لاستقبال الطلبات'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="cfg-name-ar" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Store Name (Arabic)' : 'اسم المتجر بالعربية'}
              </label>
              <input
                id="cfg-name-ar"
                type="text"
                value={draft.storeNameAr}
                onChange={(e) => setDraft((p) => ({ ...p, storeNameAr: e.target.value }))}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="cfg-whatsapp" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'WhatsApp Support Number' : 'رقم واتساب خدمة العملاء'}
              </label>
              <input
                id="cfg-whatsapp"
                type="text"
                dir="ltr"
                value={draft.whatsappNumber}
                onChange={(e) => setDraft((p) => ({ ...p, whatsappNumber: e.target.value }))}
                className="w-full text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cfg-hero-title" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Hero Main Headline (Arabic)' : 'العنوان الرئيسي في الواجهة (Hero)'}
              </label>
              <input
                id="cfg-hero-title"
                type="text"
                value={draft.heroTitleAr}
                onChange={(e) => setDraft((p) => ({ ...p, heroTitleAr: e.target.value }))}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cfg-hero-sub" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Hero Subtitle (Arabic)' : 'الوصف أسفل العنوان الرئيسي'}
              </label>
              <textarea
                id="cfg-hero-sub"
                rows={2}
                value={draft.heroSubtitleAr}
                onChange={(e) => setDraft((p) => ({ ...p, heroSubtitleAr: e.target.value }))}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div className="sm:col-span-2 pt-2 border-t border-[#F2EFE9] dark:border-[#342F2A]">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="cfg-banner-ar" className="text-xs font-medium text-[#57534E] dark:text-[#D6D3D1]">
                  {isEn ? 'Top Announcement Bar Text' : 'نص شريط الإعلان العلوي'}
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#D6D3D1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.announcementEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, announcementEnabled: e.target.checked }))}
                    className="accent-[#9A6B2F]"
                  />
                  <span>{isEn ? 'Show Bar' : 'تفعيل الشريط'}</span>
                </label>
              </div>
              <input
                id="cfg-banner-ar"
                type="text"
                value={draft.announcementTextAr}
                onChange={(e) => setDraft((p) => ({ ...p, announcementTextAr: e.target.value }))}
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            {!draft.storeOpen && (
              <div className="sm:col-span-2">
                <label htmlFor="cfg-maint" className="block text-xs text-amber-700 dark:text-amber-300 mb-1">
                  {isEn ? 'Maintenance Banner Message' : 'رسالة الإغلاق المؤقت للعملاء'}
                </label>
                <input
                  id="cfg-maint"
                  type="text"
                  value={draft.maintenanceMessage}
                  onChange={(e) => setDraft((p) => ({ ...p, maintenanceMessage: e.target.value }))}
                  className="w-full border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Shipping & Fees Configuration */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <Truck className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
            <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Shipping Thresholds & Service Fees' : 'إعدادات الشحن والرسوم'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="cfg-free-ship" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Free Shipping Over (SAR)' : 'حد الشحن المجاني (ر.س)'}
              </label>
              <input
                id="cfg-free-ship"
                type="number"
                min={0}
                max={5000}
                value={draft.freeShippingThreshold}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, freeShippingThreshold: Number(e.target.value) || 0 }))
                }
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="cfg-ship-fee" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Standard Shipping Fee (SAR)' : 'رسوم الشحن العادي (ر.س)'}
              </label>
              <input
                id="cfg-ship-fee"
                type="number"
                min={0}
                max={500}
                value={draft.standardShippingFee}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, standardShippingFee: Number(e.target.value) || 0 }))
                }
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="cfg-cod-fee" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                {isEn ? 'Cash on Delivery Fee (SAR)' : 'رسوم الدفع عند الاستلام (ر.س)'}
              </label>
              <input
                id="cfg-cod-fee"
                type="number"
                min={0}
                max={200}
                value={draft.codSurchargeFee}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, codSurchargeFee: Number(e.target.value) || 0 }))
                }
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm tabular-nums text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>
          </div>
        </div>

        {/* Active Payment Methods */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Enabled Checkout Payment Gateways' : 'بوابات وطرق الدفع المفعلة بالمتجر'}
              </h3>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#78716C] dark:text-[#A8A29E]">
              <Globe className="w-3.5 h-3.5" />
              <span>{draft.freelanceCert}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ALL_PAYMENT_METHODS.map((method) => {
              const checked = draft.enabledPaymentMethods.includes(method);
              return (
                <label
                  key={method}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#9A6B2F] bg-[#9A6B2F]/10 text-[#1C1917] dark:text-[#FAF8F5]'
                      : 'border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C] dark:text-[#A8A29E]'
                  }`}
                >
                  <span>{isEn ? PAYMENT_LABELS[method].en : PAYMENT_LABELS[method].ar}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePaymentMethod(method)}
                    className="accent-[#9A6B2F]"
                  />
                </label>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? isEn
                    ? 'Saving...'
                    : 'جاري الحفظ...'
                  : isEn
                  ? 'Save & Apply to Storefront'
                  : 'حفظ وتطبيق على المتجر فوراً'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Instant Live Notification Broadcast */}
      <form
        onSubmit={handleBroadcast}
        className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3"
      >
        <div className="flex items-center gap-2 pb-2 border-b border-[#F2EFE9] dark:border-[#342F2A]">
          <BellRing className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            {isEn ? 'Broadcast Live Store Alert' : 'إرسال إشعار فوري لجميع زوار المتجر'}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="bc-title" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Alert Title' : 'عنوان الإشعار'}
            </label>
            <input
              id="bc-title"
              type="text"
              required
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              placeholder="وصلت الآن تشكيلة العود المروكي الجديدة"
              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>
          <div>
            <label htmlFor="bc-type" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Alert Type' : 'نوع الإشعار'}
            </label>
            <select
              id="bc-type"
              value={broadcastType}
              onChange={(e) => setBroadcastType(e.target.value as NotificationType)}
              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value={NotificationType.OFFER}>عرض خاص</option>
              <option value={NotificationType.COLLECTION}>تشكيلة جديدة</option>
              <option value={NotificationType.RESTOCK}>توفر مخزون</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="bc-msg" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
              {isEn ? 'Message' : 'نص الإشعار'}
            </label>
            <input
              id="bc-msg"
              type="text"
              required
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="اطلب الآن واستمتع بشحن سريع وتغليف فاخر."
              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sendingBroadcast}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#9A6B2F] text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:bg-[#9A6B2F]/10 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sendingBroadcast ? (isEn ? 'Sending...' : 'جاري الإرسال...') : isEn ? 'Send Live Alert' : 'بث الإشعار الآن'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
