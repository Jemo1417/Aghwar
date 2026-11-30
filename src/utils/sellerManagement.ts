import {
  CategoryId,
  CustomerSubscriber,
  OfferCampaign,
  Order,
  OrderStatus,
  PaymentMethodId,
  Product,
  ProductReview,
  ProductVariant,
  StoreSettings,
} from '../types/store';
import { clampBlueprintString, normalizeArabicText } from './commerce';

export const ALL_PAYMENT_METHODS: PaymentMethodId[] = [
  PaymentMethodId.MADA,
  PaymentMethodId.APPLE_PAY,
  PaymentMethodId.STC_PAY,
  PaymentMethodId.TAMARA,
  PaymentMethodId.CREDIT_CARD,
  PaymentMethodId.BANK_TRANSFER,
  PaymentMethodId.COD,
];

export const CATEGORY_LABELS_MAP: Record<Exclude<CategoryId, CategoryId.ALL>, string> = {
  [CategoryId.ENHANCED_OUD]: 'العود الطبيعي المُحسن',
  [CategoryId.NATURAL_OUD]: 'العود الطبيعي',
  [CategoryId.BUNDLES]: 'البكجات',
  [CategoryId.MUSK]: 'المسك',
  [CategoryId.HOME_FRAGRANCE]: 'معطرات المنزل',
  [CategoryId.MABKHARA]: 'المباخر',
  [CategoryId.CHARCOAL]: 'فحم عود البخور',
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeNameAr: 'أغوار العود',
  storeNameEn: 'Aghwar Oud',
  announcementEnabled: true,
  announcementTextAr: 'توصيل مجاني عند إكمال طلبك بأكثر من 299 ريال',
  announcementTextEn: 'Free shipping on orders over 299 SAR across Saudi Arabia',
  heroKickerAr: 'أغوار العود — دهن عود معتق وبخور فاخر',
  heroTitleAr: 'أسرارُ الفخامة من أعمق الغابات',
  heroSubtitleAr:
    'من قلب الأغوار الإندونيسية النائية، نكشف لك سر الطيب الأصيل. ننتقي كسر العود الأشدّ نقاءً وغزارة من مصدرها المباشر، لفخامةٍ تليق بمقامك وتثبت حضورك.',
  freeShippingThreshold: 299,
  standardShippingFee: 29,
  codSurchargeFee: 15,
  whatsappNumber: '+966596520350',
  freelanceCert: 'FL-873848690',
  storeOpen: true,
  maintenanceMessage: 'نعمل حالياً على تحديث المخزون وتجهيز تشكيلة جديدة، نعود لكم خلال دقائق.',
  enabledPaymentMethods: [...ALL_PAYMENT_METHODS],
  bankName: 'مصرف الراجحي',
  bankBeneficiary: 'مؤسسة أغوار العود للتجارة',
  bankIban: 'SA0380000000608010192929',
  bankInstructions: 'يرجى تحويل المبلغ المجموع وإرفاق رقم الإيصال أو إرساله عبر واتساب المتجر.',
  paymentMode: 'live',
  sellerPasscodeHash: '',
};

export function mergeStoreSettings(partial?: Partial<StoreSettings> | null): StoreSettings {
  if (!partial) return { ...DEFAULT_STORE_SETTINGS, enabledPaymentMethods: [...ALL_PAYMENT_METHODS] };

  const freeShippingThreshold =
    typeof partial.freeShippingThreshold === 'number' && !Number.isNaN(partial.freeShippingThreshold)
      ? Math.max(0, Math.min(5000, Math.round(partial.freeShippingThreshold)))
      : DEFAULT_STORE_SETTINGS.freeShippingThreshold;

  const standardShippingFee =
    typeof partial.standardShippingFee === 'number' && !Number.isNaN(partial.standardShippingFee)
      ? Math.max(0, Math.min(500, Math.round(partial.standardShippingFee)))
      : DEFAULT_STORE_SETTINGS.standardShippingFee;

  const codSurchargeFee =
    typeof partial.codSurchargeFee === 'number' && !Number.isNaN(partial.codSurchargeFee)
      ? Math.max(0, Math.min(200, Math.round(partial.codSurchargeFee)))
      : DEFAULT_STORE_SETTINGS.codSurchargeFee;

  const validMethods = Array.isArray(partial.enabledPaymentMethods)
    ? partial.enabledPaymentMethods.filter((m): m is PaymentMethodId =>
        ALL_PAYMENT_METHODS.includes(m)
      )
    : DEFAULT_STORE_SETTINGS.enabledPaymentMethods;

  return {
    storeNameAr: clampBlueprintString(partial.storeNameAr || DEFAULT_STORE_SETTINGS.storeNameAr, 80) || DEFAULT_STORE_SETTINGS.storeNameAr,
    storeNameEn: clampBlueprintString(partial.storeNameEn || DEFAULT_STORE_SETTINGS.storeNameEn, 80) || DEFAULT_STORE_SETTINGS.storeNameEn,
    announcementEnabled:
      typeof partial.announcementEnabled === 'boolean'
        ? partial.announcementEnabled
        : DEFAULT_STORE_SETTINGS.announcementEnabled,
    announcementTextAr:
      clampBlueprintString(partial.announcementTextAr ?? DEFAULT_STORE_SETTINGS.announcementTextAr, 200) ||
      DEFAULT_STORE_SETTINGS.announcementTextAr,
    announcementTextEn:
      clampBlueprintString(partial.announcementTextEn ?? DEFAULT_STORE_SETTINGS.announcementTextEn, 200) ||
      DEFAULT_STORE_SETTINGS.announcementTextEn,
    heroKickerAr:
      clampBlueprintString(partial.heroKickerAr ?? DEFAULT_STORE_SETTINGS.heroKickerAr, 140) ||
      DEFAULT_STORE_SETTINGS.heroKickerAr,
    heroTitleAr:
      clampBlueprintString(partial.heroTitleAr ?? DEFAULT_STORE_SETTINGS.heroTitleAr, 140) ||
      DEFAULT_STORE_SETTINGS.heroTitleAr,
    heroSubtitleAr:
      clampBlueprintString(partial.heroSubtitleAr ?? DEFAULT_STORE_SETTINGS.heroSubtitleAr, 400) ||
      DEFAULT_STORE_SETTINGS.heroSubtitleAr,
    freeShippingThreshold,
    standardShippingFee,
    codSurchargeFee,
    whatsappNumber:
      clampBlueprintString(partial.whatsappNumber ?? DEFAULT_STORE_SETTINGS.whatsappNumber, 30) ||
      DEFAULT_STORE_SETTINGS.whatsappNumber,
    freelanceCert:
      clampBlueprintString(partial.freelanceCert ?? DEFAULT_STORE_SETTINGS.freelanceCert, 40) ||
      DEFAULT_STORE_SETTINGS.freelanceCert,
    storeOpen:
      typeof partial.storeOpen === 'boolean' ? partial.storeOpen : DEFAULT_STORE_SETTINGS.storeOpen,
    maintenanceMessage:
      clampBlueprintString(partial.maintenanceMessage ?? DEFAULT_STORE_SETTINGS.maintenanceMessage, 300) ||
      DEFAULT_STORE_SETTINGS.maintenanceMessage,
    enabledPaymentMethods: validMethods.length > 0 ? validMethods : [...ALL_PAYMENT_METHODS],
    bankName: clampBlueprintString(partial.bankName ?? DEFAULT_STORE_SETTINGS.bankName, 100) || DEFAULT_STORE_SETTINGS.bankName,
    bankBeneficiary: clampBlueprintString(partial.bankBeneficiary ?? DEFAULT_STORE_SETTINGS.bankBeneficiary, 120) || DEFAULT_STORE_SETTINGS.bankBeneficiary,
    bankIban: clampBlueprintString(partial.bankIban ?? DEFAULT_STORE_SETTINGS.bankIban, 40) || DEFAULT_STORE_SETTINGS.bankIban,
    bankInstructions: clampBlueprintString(partial.bankInstructions ?? DEFAULT_STORE_SETTINGS.bankInstructions, 400) || DEFAULT_STORE_SETTINGS.bankInstructions,
    paymentMode: partial.paymentMode === 'sandbox' ? 'sandbox' : 'live',
    sellerPasscodeHash: clampBlueprintString((partial.sellerPasscodeHash ?? DEFAULT_STORE_SETTINGS.sellerPasscodeHash) || '', 128),
  };
}

export interface ProductDraftInput {
  id?: string;
  name: string;
  subtitle?: string;
  category: Exclude<CategoryId, CategoryId.ALL>;
  origin: string;
  description: string;
  notes?: string[];
  image?: string;
  featuredTag?: string;
  madeToOrder?: string;
  variants: Array<{
    id?: string;
    label: string;
    weightOrSize?: string;
    price: number;
    compareAtPrice?: number;
    stock: number;
  }>;
}

export function validateAndBuildProduct(
  input: ProductDraftInput,
  existingProduct?: Product
): { valid: true; product: Product } | { valid: false; error: string } {
  const name = clampBlueprintString(input.name || '', 140);
  if (name.length < 3) {
    return { valid: false, error: 'اسم المنتج يجب أن يكون 3 أحرف على الأقل.' };
  }

  const origin = clampBlueprintString(input.origin || '', 100) || 'إندونيسيا — منتقى بعناية';
  const description =
    clampBlueprintString(input.description || '', 800) ||
    'منتج فاخر من أغوار العود بجودة عالية وثبات يدوم طويلاً.';

  const validCategory = Object.keys(CATEGORY_LABELS_MAP).includes(input.category)
    ? input.category
    : CategoryId.ENHANCED_OUD;

  if (!Array.isArray(input.variants) || input.variants.length === 0) {
    return { valid: false, error: 'يجب إضافة خيار وزن/حجم واحد على الأقل مع السعر.' };
  }

  const builtVariants: ProductVariant[] = [];
  for (let i = 0; i < input.variants.length; i++) {
    const v = input.variants[i];
    const label = clampBlueprintString(v.label || '', 80);
    const price = Number(v.price);
    const stock = Number(v.stock);
    if (!label) {
      return { valid: false, error: `يرجى كتابة اسم الخيار رقم ${i + 1}.` };
    }
    if (!Number.isFinite(price) || price <= 0) {
      return { valid: false, error: `يرجى إدخال سعر صحيح أكبر من 0 للخيار (${label}).` };
    }
    if (!Number.isFinite(stock) || stock < 0) {
      return { valid: false, error: `كمية المخزون للخيار (${label}) يجب أن تكون 0 أو أكثر.` };
    }
    const compareAtPrice =
      typeof v.compareAtPrice === 'number' && Number.isFinite(v.compareAtPrice) && v.compareAtPrice > price
        ? Math.round(v.compareAtPrice * 100) / 100
        : undefined;

    builtVariants.push({
      id: v.id?.trim() || `var-${Date.now()}-${i}`,
      label,
      weightOrSize: clampBlueprintString(v.weightOrSize || label, 60) || label,
      price: Math.round(price * 100) / 100,
      compareAtPrice,
      stock: Math.floor(stock),
    });
  }

  const baseId =
    existingProduct?.id ||
    input.id?.trim() ||
    `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const image =
    (input.image || '').trim() ||
    existingProduct?.image ||
    '/images/salla/qR5rA5Q4yQ2Z2sG2H1iY5X4xQ3tG8uI9xN5yV6A2.jpg';

  const notes = Array.isArray(input.notes)
    ? input.notes.map((n) => clampBlueprintString(n, 40)).filter(Boolean).slice(0, 6)
    : existingProduct?.notes || ['ثبات عالي', 'تغليف فاخر'];

  const product: Product = {
    id: baseId,
    slug: existingProduct?.slug || baseId,
    sku: existingProduct?.sku || `AGH-${baseId.slice(-5).toUpperCase()}`,
    name,
    subtitle: clampBlueprintString(input.subtitle || existingProduct?.subtitle || CATEGORY_LABELS_MAP[validCategory], 140),
    category: validCategory,
    categoryLabel: CATEGORY_LABELS_MAP[validCategory],
    origin,
    description,
    notes: notes.length > 0 ? notes : ['منتج فاخر'],
    image,
    imageAlt: name,
    featuredTag: input.featuredTag?.trim() ? clampBlueprintString(input.featuredTag, 40) : undefined,
    madeToOrder: input.madeToOrder?.trim() ? clampBlueprintString(input.madeToOrder, 60) : undefined,
    soldCount: existingProduct?.soldCount ?? 0,
    originalUrl: existingProduct?.originalUrl,
    rating: existingProduct?.rating ?? 5,
    reviewCount: existingProduct?.reviewCount ?? 0,
    reviews: existingProduct?.reviews ?? [],
    variants: builtVariants,
  };

  return { valid: true, product };
}

export interface LowStockAlertItem {
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  stock: number;
  price: number;
}

export interface SellerOverviewMetrics {
  totalRevenue: number;
  todayRevenue: number;
  totalOrders: number;
  pendingFulfillmentCount: number;
  shippedCount: number;
  deliveredCount: number;
  totalProducts: number;
  totalVariants: number;
  lowStockItems: LowStockAlertItem[];
  outOfStockCount: number;
  totalCustomers: number;
  optedInCustomers: number;
  activeOffersCount: number;
  totalReviewsCount: number;
  averageStoreRating: number;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
}

export function computeSellerOverviewMetrics(
  products: Product[],
  orders: Order[],
  customers: CustomerSubscriber[],
  offers: OfferCampaign[],
  now: Date = new Date()
): SellerOverviewMetrics {
  const todayKey = now.toISOString().slice(0, 10);
  let totalRevenue = 0;
  let todayRevenue = 0;
  let pendingFulfillmentCount = 0;
  let shippedCount = 0;
  let deliveredCount = 0;

  const productPerf = new Map<string, { name: string; units: number; revenue: number }>();

  for (const order of orders) {
    const orderTotal = Math.max(0, Number(order.total) || 0);
    totalRevenue += orderTotal;
    if (order.createdAt && order.createdAt.slice(0, 10) === todayKey) {
      todayRevenue += orderTotal;
    }
    if (order.status === OrderStatus.CONFIRMED || order.status === OrderStatus.PREPARING) {
      pendingFulfillmentCount++;
    } else if (order.status === OrderStatus.SHIPPED) {
      shippedCount++;
    } else if (order.status === OrderStatus.DELIVERED) {
      deliveredCount++;
    }

    for (const item of order.items || []) {
      const existing = productPerf.get(item.productId) || {
        name: item.name,
        units: 0,
        revenue: 0,
      };
      existing.units += Math.max(0, Number(item.quantity) || 0);
      existing.revenue += Math.max(0, Number(item.price) || 0) * Math.max(0, Number(item.quantity) || 0);
      productPerf.set(item.productId, existing);
    }
  }

  const lowStockItems: LowStockAlertItem[] = [];
  let totalVariants = 0;
  let outOfStockCount = 0;
  let totalReviewsCount = 0;
  let weightedRatingSum = 0;
  let ratedProductsCount = 0;

  for (const p of products) {
    const reviewsLen = Array.isArray(p.reviews) && p.reviews.length > 0 ? p.reviews.length : p.reviewCount || 0;
    totalReviewsCount += reviewsLen;
    if (p.rating > 0) {
      weightedRatingSum += p.rating;
      ratedProductsCount++;
    }

    for (const v of p.variants) {
      totalVariants++;
      if (v.stock === 0) outOfStockCount++;
      if (v.stock <= 4) {
        lowStockItems.push({
          productId: p.id,
          productName: p.name,
          variantId: v.id,
          variantLabel: v.label,
          stock: v.stock,
          price: v.price,
        });
      }
    }
  }

  lowStockItems.sort((a, b) => a.stock - b.stock);

  const topProducts = Array.from(productPerf.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    todayRevenue: Math.round(todayRevenue * 100) / 100,
    totalOrders: orders.length,
    pendingFulfillmentCount,
    shippedCount,
    deliveredCount,
    totalProducts: products.length,
    totalVariants,
    lowStockItems,
    outOfStockCount,
    totalCustomers: customers.length,
    optedInCustomers: customers.filter((c) => c.marketingOptIn).length,
    activeOffersCount: offers.filter((o) => o.active).length,
    totalReviewsCount,
    averageStoreRating:
      ratedProductsCount > 0 ? Number((weightedRatingSum / ratedProductsCount).toFixed(1)) : 5,
    topProducts,
  };
}

export function filterSellerProducts(
  products: Product[],
  options: {
    search?: string;
    category?: CategoryId;
    stockFilter?: 'all' | 'low' | 'out';
  }
): Product[] {
  const q = normalizeArabicText(options.search || '');
  return products.filter((p) => {
    if (options.category && options.category !== CategoryId.ALL && p.category !== options.category) {
      return false;
    }
    if (options.stockFilter === 'out') {
      if (!p.variants.some((v) => v.stock === 0)) return false;
    } else if (options.stockFilter === 'low') {
      if (!p.variants.some((v) => v.stock <= 4)) return false;
    }
    if (!q) return true;
    const haystack = normalizeArabicText(
      `${p.name} ${p.subtitle} ${p.categoryLabel} ${p.origin} ${p.sku || ''}`
    );
    return haystack.includes(q);
  });
}

export function filterSellerOrders(
  orders: Order[],
  options: {
    search?: string;
    status?: OrderStatus | 'all';
    paymentMethod?: PaymentMethodId | 'all';
  }
): Order[] {
  const q = normalizeArabicText(options.search || '');
  return orders.filter((order) => {
    if (options.status && options.status !== 'all' && order.status !== options.status) {
      return false;
    }
    if (
      options.paymentMethod &&
      options.paymentMethod !== 'all' &&
      order.paymentMethod !== options.paymentMethod
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = normalizeArabicText(
      `${order.orderNumber} ${order.customer.fullName} ${order.customer.phone} ${order.customer.city} ${order.customerEmail || ''}`
    );
    return haystack.includes(q);
  });
}

export interface FlattenedProductReview extends ProductReview {
  productId: string;
  productName: string;
  productImage: string;
}

export function collectAllProductReviews(products: Product[]): FlattenedProductReview[] {
  const list: FlattenedProductReview[] = [];
  for (const product of products) {
    for (const review of product.reviews || []) {
      list.push({
        ...review,
        productId: product.id,
        productName: product.name,
        productImage: product.image,
      });
    }
  }
  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return list;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export function buildOrdersCsv(orders: Order[]): string {
  const header = [
    'رقم الطلب',
    'التاريخ',
    'الحالة',
    'اسم العميل',
    'الجوال',
    'المدينة',
    'العنوان',
    'وسيلة الدفع',
    'عدد الأصناف',
    'الإجمالي (ر.س)',
  ];
  const rows = orders.map((o) => [
    o.orderNumber,
    o.createdAt,
    o.status,
    o.customer.fullName,
    o.customer.phone,
    o.customer.city,
    o.customer.address,
    o.paymentLabel,
    o.items.reduce((sum, i) => sum + i.quantity, 0),
    o.total,
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildCustomersCsv(customers: CustomerSubscriber[]): string {
  const header = [
    'الاسم',
    'البريد الإلكتروني',
    'الجوال',
    'المدينة',
    'العنوان',
    'موافق على العروض',
    'تاريخ التسجيل',
  ];
  const rows = customers.map((c) => [
    c.displayName,
    c.email,
    c.phone,
    c.city,
    c.address,
    c.marketingOptIn ? 'نعم' : 'لا',
    c.createdAt,
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
