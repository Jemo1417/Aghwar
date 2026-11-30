import {
  CardDetails,
  CartItem,
  CategoryId,
  CustomerSubscriber,
  OfferTargetSegment,
  PaymentMethodId,
  Product,
  SortOption,
} from '../types/store';

export const FREE_SHIPPING_THRESHOLD = 299;
export const STANDARD_SHIPPING_FEE = 29;
export const COD_SURCHARGE_FEE = 15;
export const SAUDI_VAT_RATE = 0.15;

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  codFee: number;
  vatIncluded: number;
  total: number;
  remainingForFreeShipping: number;
}

export function formatSAR(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `${rounded.toLocaleString('en-US', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} ر.س`;
}

export interface ShippingFeeConfig {
  freeShippingThreshold?: number;
  standardShippingFee?: number;
  codSurchargeFee?: number;
}

export function calculateCartSummary(
  items: CartItem[],
  paymentMethod: PaymentMethodId = PaymentMethodId.MADA,
  config?: ShippingFeeConfig
): CartSummary {
  const threshold =
    typeof config?.freeShippingThreshold === 'number' && config.freeShippingThreshold >= 0
      ? config.freeShippingThreshold
      : FREE_SHIPPING_THRESHOLD;
  const standardFee =
    typeof config?.standardShippingFee === 'number' && config.standardShippingFee >= 0
      ? config.standardShippingFee
      : STANDARD_SHIPPING_FEE;
  const codSurcharge =
    typeof config?.codSurchargeFee === 'number' && config.codSurchargeFee >= 0
      ? config.codSurchargeFee
      : COD_SURCHARGE_FEE;

  const itemCount = items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, item.price) * Math.max(0, item.quantity),
    0
  );

  const qualifiesFreeShipping = subtotal > threshold;
  const shippingFee =
    subtotal === 0 || qualifiesFreeShipping ? 0 : standardFee;
  const codFee =
    subtotal > 0 && paymentMethod === PaymentMethodId.COD ? codSurcharge : 0;
  const total = Math.round((subtotal + shippingFee + codFee) * 100) / 100;
  const vatIncluded = Math.round((total - total / (1 + SAUDI_VAT_RATE)) * 100) / 100;
  const remainingForFreeShipping =
    qualifiesFreeShipping || subtotal === 0
      ? 0
      : Math.max(0.01, Math.round((threshold + 1 - subtotal) * 100) / 100);

  return {
    itemCount,
    subtotal,
    shippingFee,
    codFee,
    vatIncluded,
    total,
    remainingForFreeShipping,
  };
}

export function calculateTamaraInstallments(
  total: number,
  count = 4
): { count: number; amounts: number[]; scheduleLabels: string[] } {
  const safeCount = Math.max(2, Math.floor(count));
  const totalHalalas = Math.round(Math.max(0, total) * 100);
  const baseHalalas = Math.floor(totalHalalas / safeCount);
  const remainder = totalHalalas - baseHalalas * safeCount;

  const amounts = Array.from({ length: safeCount }, (_, index) => {
    const halalas = index === 0 ? baseHalalas + remainder : baseHalalas;
    return halalas / 100;
  });

  const scheduleLabels = ['اليوم عند التأكيد', 'بعد شهر', 'بعد شهرين', 'بعد 3 أشهر'].slice(
    0,
    safeCount
  );

  return { count: safeCount, amounts, scheduleLabels };
}

export function normalizeArabicText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

export function filterProducts(
  products: Product[],
  category: CategoryId,
  searchQuery: string,
  sortBy: SortOption = 'featured'
): Product[] {
  const normalizedQuery = normalizeArabicText(searchQuery);

  const filtered = products.filter((product) => {
    const matchesCategory = category === CategoryId.ALL || product.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;

    const haystack = normalizeArabicText(
      [
        product.name,
        product.subtitle,
        product.origin,
        product.categoryLabel,
        product.sku || '',
        product.description,
        ...product.notes,
      ].join(' ')
    );
    return haystack.includes(normalizedQuery);
  });

  if (sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.variants[0].price - b.variants[0].price);
  }
  if (sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.variants[0].price - a.variants[0].price);
  }
  return filtered;
}

export function validateSaudiPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s\-()]/g, '');
  return /^(05\d{8}|\+?9665\d{8})$/.test(cleaned);
}

export function detectCardBrand(cardNumber: string): 'mada' | 'visa' | 'mastercard' | 'unknown' {
  const digits = cardNumber.replace(/\D/g, '');
  if (!digits) return 'unknown';
  // Common Saudi Mada BIN prefixes (e.g. 4407, 4464, 5888, 6361, 9682)
  if (/^(4407|4464|4847|5888|6361|9682)/.test(digits)) return 'mada';
  if (/^4/.test(digits)) return 'visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  return 'unknown';
}

export function passesLuhnCheck(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function validateCardInput(
  card: CardDetails,
  now: Date = new Date()
): { valid: boolean; error?: string; brand: 'mada' | 'visa' | 'mastercard' | 'unknown' } {
  const digits = card.cardNumber.replace(/\D/g, '');
  const brand = detectCardBrand(digits);

  if (!passesLuhnCheck(digits)) {
    return { valid: false, error: 'رقم البطاقة غير صحيح، يرجى التأكد من الأرقام.', brand };
  }

  const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(card.expiry.trim());
  if (!expiryMatch) {
    return { valid: false, error: 'صيغة تاريخ الانتهاء يجب أن تكون MM/YY.', brand };
  }

  const month = Number(expiryMatch[1]);
  const year = 2000 + Number(expiryMatch[2]);
  if (month < 1 || month > 12) {
    return { valid: false, error: 'شهر الانتهاء غير صالح.', brand };
  }

  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { valid: false, error: 'البطاقة منتهية الصلاحية.', brand };
  }

  if (!/^\d{3,4}$/.test(card.cvv.trim())) {
    return { valid: false, error: 'رمز الأمان CVV يجب أن يكون 3 أو 4 أرقام.', brand };
  }

  if (card.holderName.trim().length < 3) {
    return { valid: false, error: 'يرجى إدخال اسم حامل البطاقة.', brand };
  }

  return { valid: true, brand };
}

export function getPaymentMethodLabel(method: PaymentMethodId): string {
  switch (method) {
    case PaymentMethodId.MADA:
      return 'بطاقة مدى (Mada)';
    case PaymentMethodId.APPLE_PAY:
      return 'Apple Pay';
    case PaymentMethodId.STC_PAY:
      return 'STC Pay';
    case PaymentMethodId.TAMARA:
      return 'تمارا — 4 دفعات بدون فوائد';
    case PaymentMethodId.CREDIT_CARD:
      return 'بطاقة ائتمانية (Visa / Mastercard)';
    case PaymentMethodId.BANK_TRANSFER:
      return 'التحويل البنكي المباشر (IBAN)';
    case PaymentMethodId.COD:
      return 'الدفع عند الاستلام';
  }
}

export function clampBlueprintString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

export function filterCustomersBySegment(
  customers: CustomerSubscriber[],
  segment: OfferTargetSegment
): CustomerSubscriber[] {
  return customers.filter((customer) => {
    if (!customer.marketingOptIn) return false;
    if (segment === 'flash_offers') return customer.flashOffers;
    if (segment === 'restock_alerts') return customer.restockAlerts;
    return true;
  });
}

export function isOfferVisibleToCustomer(
  offerSegment: OfferTargetSegment,
  marketingOptIn: boolean,
  flashOffers: boolean,
  restockAlerts: boolean
): boolean {
  if (!marketingOptIn) return false;
  if (offerSegment === 'flash_offers') return flashOffers;
  if (offerSegment === 'restock_alerts') return restockAlerts;
  return true;
}

export function validateOfferCampaignInput(input: {
  title: string;
  message: string;
  promoCode: string;
  discountPercent: number;
}): { valid: boolean; error?: string } {
  const title = input.title.trim();
  const message = input.message.trim();
  const promoCode = input.promoCode.trim();
  const discount = Number(input.discountPercent);

  if (title.length < 3 || title.length > 140) {
    return { valid: false, error: 'عنوان العرض يجب أن يكون بين 3 و 140 حرفاً.' };
  }
  if (message.length < 5 || message.length > 600) {
    return { valid: false, error: 'تفاصيل العرض يجب أن تكون بين 5 و 600 حرف.' };
  }
  if (promoCode.length > 32) {
    return { valid: false, error: 'كود الخصم يجب ألا يتجاوز 32 حرفاً.' };
  }
  if (!Number.isFinite(discount) || discount < 0 || discount > 90) {
    return { valid: false, error: 'نسبة الخصم يجب أن تكون بين 0% و 90%.' };
  }

  return { valid: true };
}

