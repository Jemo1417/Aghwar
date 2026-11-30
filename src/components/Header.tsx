import React, { useState } from 'react';
import { Bell, Menu, ShoppingBag, X } from 'lucide-react';
import { STORE_METADATA } from '../data/products';
import { LanguageCode, StoreSettings } from '../types/store';
import { UI_COPY } from '../utils/i18n';

interface HeaderProps {
  cartCount: number;
  unreadNotifications: number;
  language: LanguageCode;
  isSignedIn?: boolean;
  storeSettings?: StoreSettings;
  onOpenCart: () => void;
  onOpenNotifications: () => void;
  onOpenTracking: () => void;
  onOpenSellerPortal: () => void;
  onOpenProfile: () => void;
  onOpenPolicy: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  unreadNotifications,
  language,
  isSignedIn = false,
  storeSettings,
  onOpenCart,
  onOpenNotifications,
  onOpenTracking,
  onOpenSellerPortal,
  onOpenProfile,
  onOpenPolicy,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const copy = UI_COPY[language];
  const isEn = language === 'en';
  const brandName = isEn
    ? storeSettings?.storeNameEn?.trim() || copy.brand
    : storeSettings?.storeNameAr?.trim() || copy.brand;
  const showAnnouncement = storeSettings ? storeSettings.announcementEnabled : true;
  const announcementText = isEn
    ? storeSettings?.announcementTextEn?.trim() ||
      `Free shipping on orders over ${storeSettings?.freeShippingThreshold ?? 299} SAR across Saudi Arabia`
    : storeSettings?.announcementTextAr?.trim() ||
      `توصيل مجاني عند إكمال طلبك بأكثر من ${storeSettings?.freeShippingThreshold ?? 299} ريال`;
  const isStorePaused = storeSettings?.storeOpen === false;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 dark:bg-[#141210]/95 backdrop-blur-sm border-b border-[#E7E2D8] dark:border-[#342F2A] transition-colors">
      {/* Top Announcement Bar */}
      {showAnnouncement && (
        <div className="bg-[#9A6B2F] dark:bg-[#7A5220] text-[#FAF8F5] text-[11px] sm:text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>{announcementText}</span>
            </span>
            <button
              type="button"
              onClick={onOpenPolicy}
              className="underline underline-offset-2 hover:text-white/90 cursor-pointer shrink-0"
            >
              {isEn ? 'Exchange & Return Policy' : 'سياسة الاستبدال والاسترجاع'}
            </button>
          </div>
        </div>
      )}

      {isStorePaused && (
        <div
          role="status"
          className="bg-amber-950 text-amber-100 text-xs py-2 px-4 border-b border-amber-800/60"
        >
          <div className="max-w-7xl mx-auto text-center font-medium">
            {storeSettings?.maintenanceMessage ||
              (isEn
                ? 'Store checkout is temporarily paused for inventory updates.'
                : 'المتجر في وضع التحديث المؤقت حالياً، نعود لكم خلال دقائق.')}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo + Wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F] rounded"
        >
          <img
            src={STORE_METADATA.logo}
            alt={brandName}
            className="w-8 h-8 rounded-lg object-cover border border-[#E7E2D8] dark:border-[#342F2A]"
          />
          <span>{brandName}</span>
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav
          aria-label={language === 'en' ? 'Primary navigation' : 'التنقل الرئيسي'}
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E] dark:text-[#D6D3D1]"
        >
          <a
            href="#catalog"
            className="hover:text-[#1C1917] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A6B2F]"
          >
            {copy.navShop}
          </a>
          <button
            type="button"
            onClick={onOpenTracking}
            className="hover:text-[#1C1917] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A6B2F] cursor-pointer"
          >
            {copy.navTracking}
          </button>
          <button
            type="button"
            onClick={onOpenSellerPortal}
            className="hover:text-[#1C1917] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A6B2F] cursor-pointer"
          >
            {copy.navSeller}
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="hover:text-[#1C1917] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A6B2F] cursor-pointer"
          >
            {unreadNotifications > 0
              ? `${copy.navNotifications} (${unreadNotifications})`
              : copy.navNotifications}
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 hover:text-[#1C1917] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A6B2F] cursor-pointer"
          >
            {isSignedIn && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                title={isEn ? 'Cloud account connected' : 'الحساب السحابي متصل'}
              />
            )}
            <span>{copy.navProfile}</span>
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`${copy.cartButton} (${cartCount})`}
            className="inline-flex items-center gap-2 bg-[#1C1917] dark:bg-[#9A6B2F] text-[#FAF8F5] px-4 py-2 text-xs sm:text-sm font-medium rounded-lg hover:opacity-90 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A6B2F]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="tabular-nums">
              {copy.cartButton} ({cartCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={
              mobileMenuOpen
                ? language === 'en'
                  ? 'Close menu'
                  : 'إغلاق القائمة'
                : language === 'en'
                ? 'Open menu'
                : 'فتح القائمة'
            }
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F2EFE9] dark:hover:bg-[#26221E]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label={language === 'en' ? 'Mobile menu' : 'قائمة الجوال'}
          className="md:hidden border-t border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] px-4 py-3 flex flex-col gap-1 text-sm font-medium text-[#44403C] dark:text-[#D6D3D1]"
        >
          <a
            href="#catalog"
            onClick={() => setMobileMenuOpen(false)}
            className="py-2.5 px-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#26221E]"
          >
            {copy.navShop}
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenTracking();
            }}
            className="text-start py-2.5 px-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#26221E]"
          >
            {copy.navTracking}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenSellerPortal();
            }}
            className="text-start py-2.5 px-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#26221E]"
          >
            {copy.navSeller}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenNotifications();
            }}
            className="text-start py-2.5 px-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#26221E]"
          >
            {unreadNotifications > 0
              ? `${copy.navNotifications} (${unreadNotifications})`
              : copy.navNotifications}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenProfile();
            }}
            className="text-start py-2.5 px-2 rounded-lg hover:bg-[#F2EFE9] dark:hover:bg-[#26221E] flex items-center gap-2"
          >
            {isSignedIn && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
            <span>{copy.navProfile}</span>
          </button>
        </nav>
      )}
    </header>
  );
};
