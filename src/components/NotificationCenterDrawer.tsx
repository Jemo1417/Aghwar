import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Copy,
  LogIn,
  Send,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  CloudAccountUser,
  LiveNotification,
  NotificationPreferences,
  NotificationType,
  OfferCampaign,
} from '../types/store';

interface NotificationCenterDrawerProps {
  open: boolean;
  notifications: LiveNotification[];
  offers: OfferCampaign[];
  preferences: NotificationPreferences;
  sseConnected: boolean;
  authUser: CloudAccountUser | null;
  onClose: () => void;
  onOpenProfile: () => void;
  onUpdatePreferences: (next: NotificationPreferences) => void;
  onMarkAllRead: () => void;
  onTriggerDemoAlert: (type: NotificationType) => Promise<void>;
}

export const NotificationCenterDrawer: React.FC<NotificationCenterDrawerProps> = ({
  open,
  notifications,
  offers,
  preferences,
  sseConnected,
  authUser,
  onClose,
  onOpenProfile,
  onUpdatePreferences,
  onMarkAllRead,
  onTriggerDemoAlert,
}) => {
  const [sending, setSending] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [browserPermission, setBrowserPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  if (!open) return null;

  const requestBrowserPush = async () => {
    if (typeof Notification === 'undefined') {
      setBrowserPermission('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setBrowserPermission(result);
    if (result === 'granted') {
      onUpdatePreferences({ ...preferences, browserPushEnabled: true });
      new Notification('أغوار للعود', {
        body: 'تم تفعيل التنبيهات اللحظية لطلباتك وتوفر العود النادر بنجاح.',
        icon: '/pwa-192x192.png',
      });
    }
  };

  const handleTest = async (type: NotificationType) => {
    setSending(true);
    try {
      await onTriggerDemoAlert(type);
    } finally {
      setSending(false);
    }
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="مركز التنبيهات اللحظية"
    >
      <div className="w-full max-w-md bg-[#FAF8F5] dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] h-full flex flex-col shadow-2xl border-r border-[#E7E2D8] dark:border-[#342F2A]">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">التنبيهات والعروض</h2>
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
              {authUser
                ? `متصل بالحساب السحابي (${authUser.email})`
                : sseConnected
                ? 'البث المباشر متصل'
                : 'جاري إعادة الاتصال بالتنبيهات...'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مركز التنبيهات"
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Cloud Customer Offers Feed */}
          <div className="bg-white dark:bg-[#26221E] border border-[#9A6B2F]/35 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                <h3 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  عروض المتجر المخصصة للعملاء المسجلين
                </h3>
              </div>
              {offers.length > 0 && (
                <span className="text-[11px] font-semibold text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
                  ({offers.length})
                </span>
              )}
            </div>

            {!authUser ? (
              <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-3.5 space-y-2.5">
                <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                  سجّل دخولك لتخزين ملفك في قاعدة بيانات Cloudflare واستقبال العروض وكوبونات الخصم المرسلة من إدارة المتجر.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfile();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>تسجيل الدخول لاستلام العروض</span>
                </button>
              </div>
            ) : offers.length === 0 ? (
              <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                لا توجد عروض ترويجية نشطة في حسابك حالياً — سيتم إشعارك تلقائياً فور إطلاق أي عرض جديد.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {offers.map((offer) => (
                  <li
                    key={offer.id}
                    className="rounded-xl border border-[#9A6B2F]/35 bg-[#FAF8F5] dark:bg-[#2A241D] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {offer.title}
                      </h4>
                      {offer.discountPercent > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#9A6B2F] text-white text-[11px] font-bold tabular-nums shrink-0">
                          خصم {offer.discountPercent}%
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                      {offer.message}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      {offer.promoCode ? (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(offer.promoCode)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-[#141210] border border-dashed border-[#9A6B2F] text-xs font-mono font-bold text-[#9A6B2F] dark:text-[#C99449] cursor-pointer"
                        >
                          {copiedCode === offer.promoCode ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>تم نسخ {offer.promoCode}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>كود الخصم: {offer.promoCode}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span />
                      )}
                      <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                        {formatTime(offer.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Browser Push & Channel Settings */}
          <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">إشعارات المتصفح والجوال</p>
                <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                  {browserPermission === 'granted'
                    ? 'مفعّلة — ستصلك التنبيهات فوراً'
                    : browserPermission === 'denied'
                    ? 'تم تقييد إشعارات المتصفح — تصلك التنبيهات المباشرة داخل التطبيق'
                    : browserPermission === 'unsupported'
                    ? 'التنبيهات المباشرة مفعلة داخل التطبيق'
                    : 'فعّل الإشعارات لاستقبال تحديثات الشحن'}
                </p>
              </div>
              {browserPermission === 'default' && (
                <button
                  type="button"
                  onClick={requestBrowserPush}
                  className="px-3 py-1.5 rounded-lg bg-[#9A6B2F] text-white text-xs font-medium hover:bg-[#825925] cursor-pointer shrink-0"
                >
                  تفعيل الآن
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-2.5 text-xs">
              {(
                [
                  ['orderUpdates', 'تحديثات حالة الطلب والشحن الفوري'],
                  ['restockAlerts', 'تنبيهات توفر دهن العود والأصناف النادرة'],
                  ['flashOffers', 'تنبيهات العروض والخصومات السريعة'],
                  ['newArrivals', 'إصدارات العطور والمجموعات الجديدة'],
                ] as Array<[keyof NotificationPreferences, string]>
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-[#44403C] dark:text-[#D6D3D1]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences[key])}
                    onChange={(e) =>
                      onUpdatePreferences({ ...preferences, [key]: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#9A6B2F] rounded cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Live Test Triggers */}
          <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">اختبار التنبيهات الفورية المباشرة:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={() => handleTest(NotificationType.RESTOCK)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#1E1B18] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-[#9A6B2F] dark:text-[#C99449]" />
                <span>تنبيه توفر عود</span>
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => handleTest(NotificationType.OFFER)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#1E1B18] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[#9A6B2F] dark:text-[#C99449]" />
                <span>تنبيه عرض خاص</span>
              </button>
            </div>
          </div>

          {/* Live Notifications Feed */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">سجل التنبيهات الواردة</h3>
              {notifications.some((n) => !n.read) && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs text-[#9A6B2F] dark:text-[#C99449] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>تحديد الكل كمقروء</span>
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] p-8 text-center text-xs text-[#78716C] dark:text-[#A8A29E]">
                لا توجد تنبيهات حالياً.
              </div>
            ) : (
              <ul className="space-y-3">
                {notifications.map((notif) => (
                  <li
                    key={notif.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      notif.read
                        ? 'border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E]'
                        : 'border-[#9A6B2F]/40 bg-[#FAF8F5] dark:bg-[#2A241D]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {notif.type === NotificationType.COLLECTION ? (
                          <Sparkles className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449] shrink-0" />
                        ) : (
                          <Bell className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449] shrink-0" />
                        )}
                        <h4 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">{notif.title}</h4>
                      </div>
                      <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums shrink-0">
                        {formatTime(notif.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] mt-1.5 leading-relaxed">{notif.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
