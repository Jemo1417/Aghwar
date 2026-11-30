import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Globe,
  LogIn,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { SAUDI_CITIES } from '../data/products';
import { STORE_OWNER_EMAIL } from '../utils/cloudflareAuth';
import {
  CloudAccountUser,
  LanguageCode,
  NotificationPreferences,
  ThemeMode,
  UserProfile,
} from '../types/store';

interface ProfileModalProps {
  open: boolean;
  profile: UserProfile;
  preferences: NotificationPreferences;
  authUser: CloudAccountUser | null;
  authLoading: boolean;
  isAdmin: boolean;
  cloudSaving: boolean;
  cloudStatusMessage: string | null;
  databaseBackend?: string;
  onClose: () => void;
  onUpdateProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  onUpdatePreferences: React.Dispatch<React.SetStateAction<NotificationPreferences>>;
  onSignInEmail: (input: {
    email: string;
    displayName?: string;
    phone?: string;
    adminKey?: string;
  }) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveToCloud: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  profile,
  preferences,
  authUser,
  authLoading,
  isAdmin,
  cloudSaving,
  cloudStatusMessage,
  databaseBackend,
  onClose,
  onUpdateProfile,
  onUpdatePreferences,
  onSignInEmail,
  onSignInGoogle,
  onSignOut,
  onSaveToCloud,
}) => {
  const [authActionPending, setAuthActionPending] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginName, setLoginName] = useState(profile.displayName || '');
  const [loginPhone, setLoginPhone] = useState(profile.phone || '');
  const [loginAdminKey, setLoginAdminKey] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  if (!open) return null;

  const isEn = profile.language === 'en';
  const showAdminKeyInput = loginEmail.trim().toLowerCase() === STORE_OWNER_EMAIL;

  const setLanguage = (language: LanguageCode) => {
    onUpdateProfile((prev) => ({ ...prev, language }));
  };

  const setTheme = (theme: ThemeMode) => {
    onUpdateProfile((prev) => ({ ...prev, theme }));
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setAuthActionPending(true);
    try {
      await onSignInEmail({
        email: loginEmail.trim(),
        displayName: loginName.trim(),
        phone: loginPhone.trim(),
        adminKey: loginAdminKey.trim() || undefined,
      });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setAuthActionPending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError(null);
    setAuthActionPending(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.');
    } finally {
      setAuthActionPending(false);
    }
  };

  const handleSaveAndClose = async () => {
    if (authUser) {
      await onSaveToCloud();
    }
    onClose();
  };

  const backendBadgeLabel =
    databaseBackend === 'cloudflare-d1'
      ? 'Cloudflare D1'
      : databaseBackend === 'cloudflare-kv'
      ? 'Cloudflare KV'
      : 'Cloudflare API';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
            <h2 id="profile-modal-title" className="text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Account, Cloudflare DB & Preferences' : 'حسابي وقاعدة بيانات Cloudflare والتفضيلات'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close profile settings' : 'إغلاق إعدادات الحساب'}
            className="p-1.5 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Cloudflare Database Account Sync Card */}
          <div className="bg-white dark:bg-[#26221E] border border-[#9A6B2F]/35 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {authUser?.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'Customer'}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full border border-[#E7E2D8] dark:border-[#342F2A] object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {authUser
                        ? authUser.displayName || profile.displayName || (isEn ? 'Signed-in Customer' : 'عميل مسجل')
                        : isEn
                        ? 'Sign in to Cloudflare Database'
                        : 'تسجيل الدخول للحفظ في قاعدة بيانات Cloudflare'}
                    </h3>
                    {authUser && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isEn ? `Synced (${backendBadgeLabel})` : `محفوظ في ${backendBadgeLabel}`}</span>
                      </span>
                    )}
                    {isAdmin && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A6B2F] dark:text-[#C99449]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Store Admin' : 'مالك المتجر'}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#78716C] dark:text-[#A8A29E] leading-relaxed mt-0.5 break-words">
                    {authUser
                      ? authUser.email
                      : isEn
                      ? 'Save your profile & orders directly to Cloudflare D1 / KV and receive store offers.'
                      : 'سجّل دخولك بالبريد الإلكتروني أو بحساب Google لحفظ بياناتك وطلباتك في قاعدة بيانات Cloudflare واستلام العروض الخاصة.'}
                  </p>
                </div>
              </div>

              {authUser && (
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
                </button>
              )}
            </div>

            {!authUser && (
              <form onSubmit={handleEmailSignIn} className="space-y-3 pt-2 border-t border-[#F2EFE9] dark:border-[#342F2A]">
                {loginError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-2 text-xs text-red-800 dark:text-red-200"
                  >
                    {loginError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="cf-login-email" className="block text-[11px] text-[#57534E] dark:text-[#D6D3D1] mb-1">
                      {isEn ? 'Email Address' : 'البريد الإلكتروني'}
                    </label>
                    <input
                      id="cf-login-email"
                      type="email"
                      dir="ltr"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="customer@example.com"
                      className="w-full text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cf-login-name" className="block text-[11px] text-[#57534E] dark:text-[#D6D3D1] mb-1">
                      {isEn ? 'Full Name (Optional)' : 'الاسم (اختياري)'}
                    </label>
                    <input
                      id="cf-login-name"
                      type="text"
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder={isEn ? 'Your Name' : 'الاسم الكريم'}
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                </div>

                {showAdminKeyInput && (
                  <div>
                    <label htmlFor="cf-login-admin-key" className="block text-[11px] text-[#9A6B2F] dark:text-[#C99449] font-medium mb-1">
                      {isEn
                        ? 'Owner Access Key (or use Google Sign-In below)'
                        : 'مفتاح الإدارة السري (أو سجّل بحساب Google أدناه مباشرة)'}
                    </label>
                    <input
                      id="cf-login-admin-key"
                      type="password"
                      dir="ltr"
                      value={loginAdminKey}
                      onChange={(e) => setLoginAdminKey(e.target.value)}
                      placeholder="ADMIN_ACCESS_KEY"
                      className="w-full text-right border border-[#9A6B2F]/50 bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={authLoading || authActionPending}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {authActionPending
                        ? isEn
                          ? 'Signing in...'
                          : 'جاري الحفظ...'
                        : isEn
                        ? 'Save & Sign in to Cloudflare DB'
                        : 'تسجيل الدخول وحفظ في Cloudflare'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={authLoading || authActionPending}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#9A6B2F]" />
                    <span>{isEn ? 'Continue with Google' : 'الدخول السريع عبر Google'}</span>
                  </button>
                </div>
              </form>
            )}

            {cloudStatusMessage && (
              <p role="status" className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449]">
                {cloudStatusMessage}
              </p>
            )}
          </div>

          {/* Theme & Language Appearance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
              <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-3">
                {isEn ? 'Interface Theme' : 'مظهر الواجهة'}
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F2EFE9] dark:bg-[#141210] rounded-lg">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={profile.theme === 'light'}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    profile.theme === 'light'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Light' : 'فاتح'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={profile.theme === 'dark'}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    profile.theme === 'dark'
                      ? 'bg-[#2E2925] text-[#FAF8F5] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Dark' : 'داكن'}</span>
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
              <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] mb-3">
                {isEn ? 'Preferred Language' : 'اللغة المفضلة'}
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#F2EFE9] dark:bg-[#141210] rounded-lg">
                <button
                  type="button"
                  onClick={() => setLanguage('ar')}
                  aria-pressed={profile.language === 'ar'}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    profile.language === 'ar'
                      ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>العربية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  aria-pressed={profile.language === 'en'}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    profile.language === 'en'
                      ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                      : 'text-[#57534E] dark:text-[#A8A29E]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>English</span>
                </button>
              </div>
            </div>
          </div>

          {/* Customer Profile Info (Auto-fills Checkout) */}
          <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
            <h3 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Saved Shipping Profile' : 'بيانات العميل المحفوظة (تُعبأ تلقائياً عند الدفع)'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-name" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                  {isEn ? 'Display Name' : 'الاسم الكامل'}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  maxLength={120}
                  value={profile.displayName}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateProfile((prev) => ({ ...prev, displayName: val }));
                    setLoginName(val);
                  }}
                  placeholder={isEn ? 'Mohammed Alotaibi' : 'محمد العتيبي'}
                  className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>

              <div>
                <label htmlFor="profile-phone" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                  {isEn ? 'Saudi Mobile' : 'رقم الجوال'}
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  dir="ltr"
                  maxLength={24}
                  value={profile.phone}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateProfile((prev) => ({ ...prev, phone: val }));
                    setLoginPhone(val);
                  }}
                  placeholder="0551234567"
                  className="w-full text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="profile-city" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                  {isEn ? 'Default City' : 'المدينة الافتراضية'}
                </label>
                <select
                  id="profile-city"
                  value={profile.city}
                  onChange={(e) => onUpdateProfile((prev) => ({ ...prev, city: e.target.value }))}
                  className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                >
                  {SAUDI_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="profile-address" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                  {isEn ? 'Default Address' : 'العنوان الافتراضي'}
                </label>
                <input
                  id="profile-address"
                  type="text"
                  maxLength={240}
                  value={profile.address}
                  onChange={(e) => onUpdateProfile((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder={isEn ? 'Al Malqa District' : 'حي الملقا'}
                  className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                />
              </div>
            </div>
          </div>

          {/* Notification & Offer Consent Preferences */}
          <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Notifications & Promotional Offers' : 'تفضيلات التنبيهات واستلام العروض'}
            </h3>
            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between gap-3 cursor-pointer pb-2 border-b border-[#F2EFE9] dark:border-[#342F2A]">
                <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                  {isEn
                    ? 'Allow receiving store promotional offers & coupons'
                    : 'الموافقة على استلام العروض الحصرية وكوبونات الخصم من المتجر'}
                </span>
                <input
                  type="checkbox"
                  checked={profile.marketingOptIn !== false}
                  onChange={(e) =>
                    onUpdateProfile((prev) => ({ ...prev, marketingOptIn: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#9A6B2F] rounded cursor-pointer"
                />
              </label>

              {(
                [
                  ['orderUpdates', isEn ? 'Real-time order & shipping updates' : 'تحديثات حالة الطلب والشحن الفوري'],
                  ['restockAlerts', isEn ? 'Rare oud restock alerts' : 'تنبيهات توفر الأصناف النادرة'],
                  ['flashOffers', isEn ? 'Exclusive promotions & offers' : 'تنبيهات العروض والخصومات'],
                  ['newArrivals', isEn ? 'New seasonal arrivals' : 'إصدارات المجموعات الجديدة'],
                ] as Array<[keyof NotificationPreferences, string]>
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="text-[#44403C] dark:text-[#D6D3D1]">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(preferences[key])}
                    onChange={(e) =>
                      onUpdatePreferences((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#9A6B2F] rounded cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <div className="flex items-center gap-2">
              {authUser && (
                <button
                  type="button"
                  disabled={cloudSaving}
                  onClick={() => void onSaveToCloud()}
                  className="px-4 py-2.5 rounded-xl border border-[#9A6B2F] text-[#9A6B2F] dark:text-[#C99449] text-xs font-semibold hover:bg-[#9A6B2F]/10 disabled:opacity-50 cursor-pointer"
                >
                  {cloudSaving
                    ? isEn
                      ? 'Saving...'
                      : 'جاري الحفظ...'
                    : isEn
                    ? 'Sync to Cloudflare'
                    : 'حفظ في قاعدة Cloudflare'}
                </button>
              )}
              <button
                type="button"
                disabled={cloudSaving}
                onClick={() => void handleSaveAndClose()}
                className="px-5 py-2.5 rounded-xl bg-[#1C1917] dark:bg-[#9A6B2F] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {authUser
                  ? isEn
                    ? 'Save & Done'
                    : 'حفظ وإغلاق'
                  : isEn
                  ? 'Done'
                  : 'حفظ محلياً وإغلاق'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
