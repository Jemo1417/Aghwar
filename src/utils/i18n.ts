import { LanguageCode } from '../types/store';

export interface ShareLinks {
  url: string;
  whatsapp: string;
  twitter: string;
  telegram: string;
  facebook: string;
}

export function buildShareLinks(baseUrl: string, title: string, slug?: string): ShareLinks {
  const cleanBase = baseUrl.split('?')[0].split('#')[0];
  const shareUrl = slug ? `${cleanBase}?product=${encodeURIComponent(slug)}` : cleanBase;
  const text = `${title} — متجر أغوار للعود`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(text);

  return {
    url: shareUrl,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text}\n${shareUrl}`)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}

export const UI_COPY: Record<
  LanguageCode,
  {
    brand: string;
    navShop: string;
    navTracking: string;
    navSeller: string;
    navNotifications: string;
    navProfile: string;
    cartButton: string;
    heroKicker: string;
    heroTitle: string;
    heroSubtitle: string;
    heroPrimaryCta: string;
    heroAlertsCta: string;
    heroSharePromo: string;
    catalogKicker: string;
    catalogTitle: string;
    searchPlaceholder: string;
    addToCart: string;
    share: string;
    chatbotTitle: string;
    chatbotSubtitle: string;
    chatbotPlaceholder: string;
  }
> = {
  ar: {
    brand: 'أغوار العود',
    navShop: 'المتجر',
    navTracking: 'تتبع الطلب',
    navSeller: 'إدارة البائع',
    navNotifications: 'التنبيهات',
    navProfile: 'حسابي',
    cartButton: 'سلة التسوق',
    heroKicker: 'أغوار العود · من قلب الأغوار الإندونيسية النائية',
    heroTitle: 'أسرار الفخامة من أعمق الغابات إلى مجلسك',
    heroSubtitle:
      'نكشف لك سر الطيب الأصيل وننتقي كسر العود الأشدّ نقاءً وغزارة من مصدرها المباشر، مع البكجات الفاخرة والمسك ومعطرات المنزل والمباخر، ودفع إلكتروني متعدد عبر مدى و Apple Pay و STC Pay وتمارا.',
    heroPrimaryCta: 'تصفح جميع السلع (16)',
    heroAlertsCta: 'التنبيهات اللحظية',
    heroSharePromo: 'مشاركة العرض',
    catalogKicker: 'كامل تشكيلة المتجر الأصلية',
    catalogTitle: 'جميع السلع والأقسام في أغوار العود',
    searchPlaceholder: 'ابحث عن كمبودي، كلمنتان، مسك، مبخرة...',
    addToCart: 'أضف للسلة',
    share: 'مشاركة',
    chatbotTitle: 'مستشار أغوار الذكي',
    chatbotSubtitle: 'اسأل عن العود والبكجات أو التوصيل والدفع',
    chatbotPlaceholder: 'اسأل عن الفرق بين الكمبودي والموروكي...',
  },
  en: {
    brand: 'Aghwar Oud',
    navShop: 'Store',
    navTracking: 'Track Order',
    navSeller: 'Seller Hub',
    navNotifications: 'Alerts',
    navProfile: 'Profile',
    cartButton: 'Bag',
    heroKicker: 'Aghwar Oud · Direct From Deep Indonesian Agarwood Forests',
    heroTitle: 'Secrets of Luxury Agarwood, Straight to Your Majlis',
    heroSubtitle:
      'Authentic enhanced and pure natural agarwood, curated gift bundles, musk, home fragrances, smart mabkharas, and charcoal — powered by Mada, Apple Pay, STC Pay, Tamara 4-pay, and live alerts.',
    heroPrimaryCta: 'Shop Full Catalog (16)',
    heroAlertsCta: 'Instant Alerts',
    heroSharePromo: 'Share Store',
    catalogKicker: 'Complete Official Catalog',
    catalogTitle: 'All Products & Collections',
    searchPlaceholder: 'Search Cambodian, Kalamantan, musk, mabkhara...',
    addToCart: 'Add to Bag',
    share: 'Share',
    chatbotTitle: 'Aghwar Oud Concierge',
    chatbotSubtitle: 'Powered by Gemini · Fragrance & order help',
    chatbotPlaceholder: 'Ask about agarwood grades, bundles, or shipping...',
  },
};
