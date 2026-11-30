export enum CategoryId {
  ALL = 'all',
  ENHANCED_OUD = 'enhanced-oud',
  NATURAL_OUD = 'natural-oud',
  BUNDLES = 'bundles',
  MUSK = 'musk',
  HOME_FRAGRANCE = 'home-fragrance',
  MABKHARA = 'mabkhara',
  CHARCOAL = 'charcoal',
}

export enum PaymentMethodId {
  MADA = 'mada',
  APPLE_PAY = 'apple-pay',
  STC_PAY = 'stc-pay',
  TAMARA = 'tamara',
  CREDIT_CARD = 'credit-card',
  BANK_TRANSFER = 'bank-transfer',
  COD = 'cod',
}

export enum OrderStatus {
  CONFIRMED = 'confirmed',
  PREPARING = 'preparing',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
}

export enum NotificationType {
  ORDER = 'order',
  RESTOCK = 'restock',
  OFFER = 'offer',
  COLLECTION = 'collection',
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc';

export interface ProductVariant {
  id: string;
  label: string;
  weightOrSize: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
}

export interface ProductReview {
  id: string;
  userEmail: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedPurchase?: boolean;
}

export interface Product {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  subtitle: string;
  category: Exclude<CategoryId, CategoryId.ALL>;
  categoryLabel: string;
  origin: string;
  description: string;
  notes: string[];
  image: string;
  imageAlt: string;
  featuredTag?: string;
  madeToOrder?: string;
  soldCount?: number;
  originalUrl?: string;
  rating: number;
  reviewCount: number;
  reviews?: ProductReview[];
  variants: ProductVariant[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  variantLabel: string;
  price: number;
  quantity: number;
  image: string;
}

export interface CustomerInfo {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  notes?: string;
}

export interface CardDetails {
  cardNumber: string;
  expiry: string;
  cvv: string;
  holderName: string;
}

export interface WhatsAppNotificationLog {
  id: string;
  event: 'order_confirmed' | 'status_update';
  orderStatus: OrderStatus;
  deliveryStatus: 'sent' | 'failed' | 'fallback_ready';
  mode: 'cloud_api' | 'wa_link_fallback';
  recipientPhone: string;
  messageId?: string;
  messagePreview: string;
  waLink: string;
  sentAt: string;
  error?: string;
}

export interface Order {
  orderNumber: string;
  userId?: string;
  customerEmail?: string;
  createdAt: string;
  status: OrderStatus;
  paymentMethod: PaymentMethodId;
  paymentLabel: string;
  paymentStatus?: 'paid' | 'pending_transfer' | 'cod_pending' | 'refunded' | 'failed';
  paymentReference?: string;
  paymentUpdatedAt?: string;
  whatsappOptIn?: boolean;
  whatsappLogs?: WhatsAppNotificationLog[];
  customer: CustomerInfo;
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  codFee: number;
  vatIncluded: number;
  total: number;
  installments?: {
    count: number;
    amounts: number[];
    scheduleLabels: string[];
  };
}

export interface LiveNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  orderNumber?: string;
}

export interface NotificationPreferences {
  browserPushEnabled: boolean;
  orderUpdates: boolean;
  restockAlerts: boolean;
  flashOffers: boolean;
  newArrivals: boolean;
}

export type LanguageCode = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  displayName: string;
  phone: string;
  city: string;
  address: string;
  language: LanguageCode;
  theme: ThemeMode;
  marketingOptIn?: boolean;
}

export type OfferTargetSegment = 'all_subscribers' | 'flash_offers' | 'restock_alerts';

export interface OfferCampaign {
  id: string;
  title: string;
  message: string;
  promoCode: string;
  discountPercent: number;
  targetSegment: OfferTargetSegment;
  recipientCount: number;
  active: boolean;
  createdByUid: string;
  createdAt: string;
}

export interface CustomerSubscriber {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  city: string;
  address: string;
  language: LanguageCode;
  theme: ThemeMode;
  marketingOptIn: boolean;
  orderUpdates: boolean;
  restockAlerts: boolean;
  flashOffers: boolean;
  newArrivals: boolean;
  authProvider?: 'email' | 'google';
  createdAt: string;
  updatedAt: string;
}

export interface CloudAccountUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  provider: 'email' | 'google';
  isAdmin: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  error?: boolean;
}

export interface StoreSettings {
  storeNameAr: string;
  storeNameEn: string;
  announcementEnabled: boolean;
  announcementTextAr: string;
  announcementTextEn: string;
  heroKickerAr: string;
  heroTitleAr: string;
  heroSubtitleAr: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  codSurchargeFee: number;
  whatsappNumber: string;
  freelanceCert: string;
  storeOpen: boolean;
  maintenanceMessage: string;
  enabledPaymentMethods: PaymentMethodId[];
  bankName: string;
  bankBeneficiary: string;
  bankIban: string;
  bankInstructions: string;
  paymentMode: 'sandbox' | 'live';
  sellerPasscodeHash?: string;
}

export interface SupportMessage {
  id: string;
  sender: 'customer' | 'support' | 'bot';
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  subject: string;
  status: 'new' | 'in_progress' | 'resolved';
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}
