import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Boxes,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Headphones,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogIn,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CATEGORY_TABS } from '../data/products';
import { getCloudflareAuthHeaders } from '../services/cloudflareStore';
import {
  CategoryId,
  CloudAccountUser,
  CustomerSubscriber,
  LanguageCode,
  NotificationType,
  OfferCampaign,
  OfferTargetSegment,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  SupportTicket,
  WhatsAppNotificationLog,
} from '../types/store';
import { formatDisplayWhatsAppPhone } from '../utils/whatsappBusiness';
import { STORE_OWNER_EMAIL } from '../utils/cloudflareAuth';
import {
  filterCustomersBySegment,
  formatSAR,
  validateOfferCampaignInput,
} from '../utils/commerce';
import {
  buildCustomersCsv,
  buildOrdersCsv,
  filterSellerOrders,
  filterSellerProducts,
  ProductDraftInput,
} from '../utils/sellerManagement';
import { SellerGmailPanel } from './SellerGmailPanel';
import { SellerMarketingTab } from './SellerMarketingTab';
import { SellerOverviewTab, SellerWorkspaceTab } from './SellerOverviewTab';
import { SellerPaymentTab } from './SellerPaymentTab';
import { SellerProductEditorModal } from './SellerProductEditorModal';
import { SellerReviewsTab } from './SellerReviewsTab';
import { SellerSalesAnalytics } from './SellerSalesAnalytics';
import { SellerStoreSettingsTab } from './SellerStoreSettingsTab';
import { SellerSupportTab } from './SellerSupportTab';

interface SellerPortalModalProps {
  open: boolean;
  products: Product[];
  orders: Order[];
  language: LanguageCode;
  authUser: CloudAccountUser | null;
  isAdmin: boolean;
  customers: CustomerSubscriber[];
  offers: OfferCampaign[];
  storeSettings: StoreSettings;
  loadingCustomers: boolean;
  loadingOrders?: boolean;
  onClose: () => void;
  onProductsUpdated: (products: Product[]) => void;
  onStoreSettingsUpdated: (settings: StoreSettings) => void;
  onOrderUpdated: (order: Order) => void;
  onOrderStatusCloudSync: (orderNumber: string, status: OrderStatus) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignInAdminKey: (adminKey: string) => Promise<void>;
  onRefreshCustomers: () => Promise<void>;
  onRefreshOrders?: () => Promise<void>;
  gmailAccessToken?: string | null;
  onAuthorizeGmail?: () => Promise<void>;
  onResetGmailToken?: () => void;
  onPublishOffer: (input: {
    title: string;
    message: string;
    promoCode: string;
    discountPercent: number;
    targetSegment: OfferTargetSegment;
    recipientCount: number;
  }) => Promise<void>;
  onToggleOfferActive: (offerId: string, active: boolean) => Promise<void>;
  tickets: SupportTicket[];
  onTicketUpdated: (ticketId: string, status: 'new' | 'in_progress' | 'resolved') => void;
}

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; ar: string; en: string }> = [
  { value: OrderStatus.CONFIRMED, ar: 'تم تأكيد الطلب', en: 'Confirmed' },
  { value: OrderStatus.PREPARING, ar: 'قيد التجهيز', en: 'Processing' },
  { value: OrderStatus.SHIPPED, ar: 'تم الشحن', en: 'Shipped' },
  { value: OrderStatus.DELIVERED, ar: 'تم التسليم', en: 'Delivered' },
];

function triggerCsvDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const SellerPortalModal: React.FC<SellerPortalModalProps> = ({
  open,
  products,
  orders,
  language,
  authUser,
  isAdmin,
  customers,
  offers,
  storeSettings,
  loadingCustomers,
  loadingOrders = false,
  onClose,
  onProductsUpdated,
  onStoreSettingsUpdated,
  onOrderUpdated,
  onOrderStatusCloudSync,
  onSignInGoogle,
  onSignInAdminKey,
  onRefreshCustomers,
  onRefreshOrders,
  gmailAccessToken = null,
  onAuthorizeGmail,
  onResetGmailToken,
  onPublishOffer,
  onToggleOfferActive,
  tickets,
  onTicketUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<SellerWorkspaceTab>('overview');
  const [isSellerAuthenticated, setIsSellerAuthenticated] = useState<boolean>(
    () => sessionStorage.getItem('aghwar_seller_auth') === 'true' || isAdmin || (authUser?.email === STORE_OWNER_EMAIL)
  );
  const [sellerPasscode, setSellerPasscode] = useState('');
  const [sellerPasscodeError, setSellerPasscodeError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Inventory filters & product editor
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState<CategoryId>(CategoryId.ALL);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);

  // Orders filters & expanded detail
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [expandedOrderNum, setExpandedOrderNum] = useState<string | null>(null);

  // Customers & Offers
  const [customerSearch, setCustomerSearch] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerMessage, setOfferMessage] = useState('');
  const [offerCode, setOfferCode] = useState('AGHWAR15');
  const [offerDiscount, setOfferDiscount] = useState<number>(15);
  const [offerSegment, setOfferSegment] = useState<OfferTargetSegment>('all_subscribers');
  const [offerError, setOfferError] = useState<string | null>(null);
  const [publishingOffer, setPublishingOffer] = useState(false);
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  // Store settings saving
  const [savingSettings, setSavingSettings] = useState(false);
  const mainScrollRef = React.useRef<HTMLElement | null>(null);

  const matchingRecipients = useMemo(
    () => filterCustomersBySegment(customers, offerSegment),
    [customers, offerSegment]
  );

  const optedInCount = useMemo(
    () => customers.filter((c) => c.marketingOptIn).length,
    [customers]
  );

  const filteredProducts = useMemo(
    () =>
      filterSellerProducts(products, {
        search: productSearch,
        category: productCategory,
        stockFilter,
      }),
    [products, productSearch, productCategory, stockFilter]
  );

  const filteredOrders = useMemo(
    () =>
      filterSellerOrders(orders, {
        search: orderSearch,
        status: orderStatusFilter,
      }),
    [orders, orderSearch, orderStatusFilter]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const customerOrderStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const o of orders) {
      const key = (o.customerEmail || o.customer.phone || '').toLowerCase();
      if (!key) continue;
      const cur = map.get(key) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += Number(o.total) || 0;
      map.set(key, cur);
    }
    return map;
  }, [orders]);

  const totalReviewsCount = useMemo(
    () => products.reduce((sum, p) => sum + (p.reviews?.length || 0), 0),
    [products]
  );

  if (!open) return null;

  if (!isSellerAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
        <div className="relative w-full max-w-md bg-[#FAF8F5] dark:bg-[#1C1917] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl shadow-2xl p-6 md:p-8 space-y-6">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 left-4 p-2 text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#9A6B2F]/10 border border-[#9A6B2F]/30 flex items-center justify-center mx-auto text-[#9A6B2F] dark:text-[#C99449]">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              بوابة دخول لوحة البائع الآمنة
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] max-w-xs mx-auto leading-relaxed">
              يرجى إدخال كلمة دخول البائع أو تسجيل الدخول بحساب مالك المتجر للوصول إلى إدارة الطلبات والمخزون والإعدادات.
            </p>
          </div>

          {sellerPasscodeError && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 text-center font-medium">
              {sellerPasscodeError}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSellerPasscodeError(null);
              try {
                const res = await fetch('/api/seller/auth', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ passcode: sellerPasscode }),
                });
                const data = await res.json();
                if (!res.ok || !data.success) {
                  throw new Error(data.error || 'كلمة المرور غير صحيحة.');
                }
                sessionStorage.setItem('aghwar_seller_auth', 'true');
                setIsSellerAuthenticated(true);
              } catch (err) {
                setSellerPasscodeError(err instanceof Error ? err.message : 'تعذر التحقق.');
              }
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="seller-passcode-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1.5">
                كلمة دخول البائع (افتراضي: aghwar2026)
              </label>
              <input
                id="seller-passcode-input"
                type="password"
                required
                dir="ltr"
                value={sellerPasscode}
                onChange={(e) => setSellerPasscode(e.target.value)}
                placeholder="أدخل كلمة المرور"
                className="w-full text-center font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#9A6B2F]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>دخول إلى لوحة البائع</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#E7E2D8] dark:border-[#342F2A] text-center space-y-3">
            <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] block">أو تسجيل الدخول السريع بحساب مالك المتجر</span>
            <button
              type="button"
              onClick={async () => {
                await onSignInGoogle();
                sessionStorage.setItem('aghwar_seller_auth', 'true');
                setIsSellerAuthenticated(true);
              }}
              className="w-full py-2.5 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] text-xs font-medium hover:bg-[#FAF8F5] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4 text-[#9A6B2F]" />
              <span>تسجيل الدخول عبر Google ({STORE_OWNER_EMAIL})</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isEn = language === 'en';

  const updateStock = async (
    productId: string,
    variantId: string,
    nextStock: number,
    notifyRestock = false
  ) => {
    const key = `${productId}-${variantId}`;
    setSavingKey(key);
    setStatusFeedback(null);
    try {
      const res = await fetch('/api/seller/inventory', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          variantId,
          stock: Math.max(0, nextStock),
          notifyRestock,
        }),
      });
      const data = (await res.json()) as { products?: Product[]; error?: string };
      if (res.ok && data.products) {
        onProductsUpdated(data.products);
        setStatusFeedback(
          notifyRestock
            ? isEn
              ? 'Stock updated & instant restock alert broadcast to customers.'
              : 'تم تحديث المخزون وإرسال تنبيه التوفر اللحظي للعملاء.'
            : isEn
            ? 'Inventory saved.'
            : 'تم تحديث كمية المخزون.'
        );
      }
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveProduct = async (draft: ProductDraftInput, existingId?: string) => {
    setSavingProduct(true);
    setStatusFeedback(null);
    try {
      const url = existingId
        ? `/api/seller/products/${encodeURIComponent(existingId)}`
        : '/api/seller/products';
      const method = existingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { products?: Product[]; error?: string };
      if (!res.ok || !data.products) {
        throw new Error(data.error || 'تعذر حفظ المنتج.');
      }
      onProductsUpdated(data.products);
      setEditorOpen(false);
      setEditingProduct(null);
      setStatusFeedback(
        existingId
          ? isEn
            ? 'Product updated successfully.'
            : 'تم تحديث بيانات المنتج والأسعار في المتجر.'
          : isEn
          ? 'New product added to store catalog.'
          : 'تمت إضافة المنتج الجديد إلى واجهة المتجر بنجاح.'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setSavingKey(`del-${productId}`);
    setStatusFeedback(null);
    try {
      const res = await fetch(`/api/seller/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
        headers: getCloudflareAuthHeaders(),
      });
      const data = (await res.json()) as { products?: Product[] };
      if (res.ok && data.products) {
        onProductsUpdated(data.products);
        setConfirmDeleteProductId(null);
        setStatusFeedback(isEn ? 'Product removed from catalog.' : 'تم حذف المنتج من المتجر.');
      }
    } finally {
      setSavingKey(null);
    }
  };

  const updateOrderStatus = async (orderNumber: string, status: OrderStatus) => {
    setSavingKey(orderNumber);
    setStatusFeedback(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as {
        order?: Order;
        whatsappAlert?: WhatsAppNotificationLog | null;
      };
      if (res.ok && data.order) {
        onOrderUpdated(data.order);
      }
      if (isAdmin) {
        await onOrderStatusCloudSync(orderNumber, status);
      }
      const waNoteAr = data.whatsappAlert
        ? data.whatsappAlert.deliveryStatus === 'sent'
          ? ' وإرسال تنبيه واتساب عبر Cloud API.'
          : ' وتجهيز رسالة واتساب للعميل.'
        : ' وإشعار العميل لحظياً.';
      setStatusFeedback(
        isEn
          ? `Order #${orderNumber} updated & WhatsApp status alert triggered.`
          : `تم تحديث حالة الطلب #${orderNumber}${waNoteAr}`
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleSendWhatsAppAlert = async (orderNumber: string) => {
    setSavingKey(`wa-${orderNumber}`);
    setStatusFeedback(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/whatsapp-notify`,
        {
          method: 'POST',
          headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ event: 'status_update' }),
        }
      );
      const data = (await res.json()) as {
        order?: Order;
        whatsappAlert?: WhatsAppNotificationLog;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setStatusFeedback(
          data.error ||
            (isEn ? 'Unable to trigger WhatsApp alert.' : 'تعذر إرسال تنبيه واتساب لهذا الطلب.')
        );
        return;
      }
      onOrderUpdated(data.order);
      setStatusFeedback(
        isEn
          ? data.whatsappAlert?.deliveryStatus === 'sent'
            ? `WhatsApp alert sent for #${orderNumber} via Meta Cloud API.`
            : `WhatsApp alert link generated for #${orderNumber}.`
          : data.whatsappAlert?.deliveryStatus === 'sent'
            ? `تم إرسال تنبيه واتساب للطلب #${orderNumber} عبر WhatsApp Business API.`
            : `تم تجهيز رابط تنبيه واتساب للطلب #${orderNumber} بنجاح.`
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleDeleteReview = async (productId: string, reviewId: string) => {
    setSavingKey(`rev-${productId}-${reviewId}`);
    setStatusFeedback(null);
    try {
      const res = await fetch(
        `/api/seller/reviews/${encodeURIComponent(productId)}/${encodeURIComponent(reviewId)}`,
        {
          method: 'DELETE',
          headers: getCloudflareAuthHeaders(),
        }
      );
      const data = (await res.json()) as { products?: Product[] };
      if (res.ok && data.products) {
        onProductsUpdated(data.products);
        setStatusFeedback(isEn ? 'Review deleted.' : 'تم حذف التقييم وتحديث متوسط المنتج.');
      }
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveSettings = async (next: StoreSettings) => {
    setSavingSettings(true);
    setStatusFeedback(null);
    try {
      const res = await fetch('/api/seller/settings', {
        method: 'PUT',
        headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(next),
      });
      const data = (await res.json()) as { settings?: StoreSettings };
      if (res.ok && data.settings) {
        onStoreSettingsUpdated(data.settings);
        setStatusFeedback(
          isEn
            ? 'Store settings saved & applied live.'
            : 'تم حفظ إعدادات المتجر وتطبيقها فوراً على الواجهة.'
        );
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSendLiveBroadcast = async (payload: {
    type: NotificationType;
    title: string;
    message: string;
  }) => {
    setStatusFeedback(null);
    const res = await fetch('/api/notifications/trigger', {
      method: 'POST',
      headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setStatusFeedback(
        isEn ? 'Live notification sent to store visitors.' : 'تم بث الإشعار اللحظي لجميع زوار المتجر.'
      );
    }
  };

  const handlePublishOfferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError(null);
    setStatusFeedback(null);

    const validation = validateOfferCampaignInput({
      title: offerTitle,
      message: offerMessage,
      promoCode: offerCode,
      discountPercent: offerDiscount,
    });
    if (!validation.valid) {
      setOfferError(validation.error || 'يرجى التحقق من بيانات العرض.');
      return;
    }

    setPublishingOffer(true);
    try {
      await onPublishOffer({
        title: offerTitle.trim(),
        message: offerMessage.trim(),
        promoCode: offerCode.trim().toUpperCase(),
        discountPercent: Number(offerDiscount) || 0,
        targetSegment: offerSegment,
        recipientCount: matchingRecipients.length,
      });
      setOfferTitle('');
      setOfferMessage('');
      setStatusFeedback(
        isEn
          ? `Offer published to Cloudflare DB for ${matchingRecipients.length} opted-in customers.`
          : `تم نشر العرض وحفظه في قاعدة بيانات Cloudflare وإرساله لـ ${matchingRecipients.length} عميل موافق على العروض.`
      );
    } catch {
      setOfferError('تعذر نشر العرض، تأكد من صلاحيات حساب مالك المتجر واتصال الشبكة.');
    } finally {
      setPublishingOffer(false);
    }
  };

  const navItems: Array<{
    id: SellerWorkspaceTab;
    labelAr: string;
    labelEn: string;
    badge?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'overview',
      labelAr: 'نظرة عامة',
      labelEn: 'Overview',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'inventory',
      labelAr: 'المنتجات والمخزون',
      labelEn: 'Catalog & Stock',
      badge: products.length,
      icon: <Boxes className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'orders',
      labelAr: 'الطلبات والفواتير',
      labelEn: 'Orders',
      badge: orders.length,
      icon: <ClipboardList className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'analytics',
      labelAr: 'تقارير المبيعات',
      labelEn: 'Analytics',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'reviews',
      labelAr: 'إدارة التقييمات',
      labelEn: 'Reviews',
      badge: totalReviewsCount || undefined,
      icon: <MessageSquare className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'customers',
      labelAr: 'العملاء والعروض',
      labelEn: 'Customers & Offers',
      badge: customers.length || undefined,
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'settings',
      labelAr: 'إعدادات التطبيق',
      labelEn: 'Store Settings',
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'payment',
      labelAr: 'إدارة الدفع والتحويلات',
      labelEn: 'Payment Management',
      icon: <CreditCard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'support',
      labelAr: 'الدعم الفني والرسائل',
      labelEn: 'Support Inbox',
      badge: tickets.length || undefined,
      icon: <Headphones className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'marketing',
      labelAr: 'مركز الإعلانات والتسويق',
      labelEn: 'Marketing Hub',
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'gmail',
      labelAr: 'بريد Gmail',
      labelEn: 'Gmail',
      icon: <Mail className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleTabSwitch = (id: SellerWorkspaceTab) => {
    setActiveTab(id);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    if (id === 'analytics' && onRefreshOrders) {
      void onRefreshOrders();
    }
    if (id === 'customers' && isAdmin && customers.length === 0) {
      void onRefreshCustomers();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-portal-title"
    >
      <div className="w-full max-w-6xl h-[92vh] rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden flex flex-col">
        {/* Top Command Header */}
        <div className="px-5 py-3.5 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-[#A8A29E]">
              <span>{storeSettings.storeNameAr}</span>
              <span aria-hidden="true">/</span>
              <span className="text-[#9A6B2F] dark:text-[#C99449] font-medium">
                {isEn ? 'Seller Command Center' : 'مركز إدارة المتجر الشامل'}
              </span>
            </div>
            <h2
              id="seller-portal-title"
              className="text-base sm:text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate"
            >
              {navItems.find((n) => n.id === activeTab)?.[isEn ? 'labelEn' : 'labelAr']}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {statusFeedback && (
              <p
                role="status"
                className="hidden sm:block text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] truncate max-w-xs"
              >
                {statusFeedback}
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close seller portal' : 'إغلاق لوحة البائع'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4" />
              <span>{isEn ? 'Close' : 'إغلاق'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Seller navigation' : 'أقسام إدارة المتجر'}
          className="flex md:hidden items-center gap-1.5 px-3 py-2 bg-[#F2EFE9] dark:bg-[#141210] border-b border-[#E7E2D8] dark:border-[#342F2A] overflow-x-auto shrink-0"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabSwitch(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                    : 'text-[#57534E] dark:text-[#A8A29E]'
                }`}
              >
                <span className="text-[#9A6B2F] dark:text-[#C99449]">{item.icon}</span>
                <span>{isEn ? item.labelEn : item.labelAr}</span>
              </button>
            );
          })}
        </div>

        {/* Body: Desktop Sidebar + Scrollable Viewport */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between bg-white dark:bg-[#26221E] border-e border-[#E7E2D8] dark:border-[#342F2A] p-3 overflow-y-auto">
            <nav
              role="tablist"
              aria-label={isEn ? 'Seller workspace sidebar' : 'قائمة لوحة البائع'}
              className="space-y-1"
            >
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabSwitch(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#9A6B2F] text-white'
                        : 'text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#FAF8F5] dark:hover:bg-[#1E1B18]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <span className={active ? 'text-white' : 'text-[#9A6B2F] dark:text-[#C99449]'}>
                        {item.icon}
                      </span>
                      <span className="truncate">{isEn ? item.labelEn : item.labelAr}</span>
                    </span>
                    {typeof item.badge === 'number' && (
                      <span
                        className={`text-[11px] tabular-nums ${
                          active ? 'text-white/90' : 'text-[#78716C] dark:text-[#A8A29E]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-3 mt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] px-2 space-y-1 text-[11px] text-[#78716C] dark:text-[#A8A29E]">
              <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                {authUser?.email || (isEn ? 'Store Operations' : 'إدارة العمليات اليومية')}
              </p>
              <p>
                {isAdmin
                  ? isEn
                    ? 'Full Store Owner Access'
                    : 'صلاحيات مالك المتجر الكاملة'
                  : isEn
                  ? 'Catalog & Order Operations'
                  : 'إدارة المنتجات والطلبات'}
              </p>
            </div>
          </aside>

          <main ref={mainScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {statusFeedback && (
              <p
                role="status"
                className="sm:hidden text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2"
              >
                {statusFeedback}
              </p>
            )}

            {/* 1. Overview Tab */}
            {activeTab === 'overview' && (
              <SellerOverviewTab
                products={products}
                orders={orders}
                customers={customers}
                offers={offers}
                language={language}
                savingKey={savingKey}
                onSelectTab={handleTabSwitch}
                onQuickUpdateOrderStatus={updateOrderStatus}
                onQuickRestock={(pid, vid, nextStock) => updateStock(pid, vid, nextStock, true)}
              />
            )}

            {/* 2. Inventory & Catalog Management Tab */}
            {activeTab === 'inventory' && (
              <div className="space-y-4" data-testid="seller-inventory-tab">
                {/* Search, Filter & Add Product Bar */}
                <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-[#78716C] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder={isEn ? 'Search product, origin, SKU...' : 'ابحث بالاسم أو المصدر أو SKU...'}
                        aria-label={isEn ? 'Search catalog' : 'البحث في المنتجات'}
                        className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5]"
                      />
                    </div>

                    <select
                      aria-label={isEn ? 'Filter by category' : 'تصفية حسب القسم'}
                      value={productCategory}
                      onChange={(e) => setProductCategory(e.target.value as CategoryId)}
                      className="border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    >
                      {CATEGORY_TABS.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {isEn ? cat.labelEn : cat.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label={isEn ? 'Filter by stock level' : 'تصفية حسب المخزون'}
                      value={stockFilter}
                      onChange={(e) => setStockFilter(e.target.value as 'all' | 'low' | 'out')}
                      className="border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                    >
                      <option value="all">{isEn ? 'All Stock' : 'كل المخزون'}</option>
                      <option value="low">{isEn ? 'Low Stock (<=4)' : 'مخزون منخفض (4 أو أقل)'}</option>
                      <option value="out">{isEn ? 'Out of Stock (0)' : 'نافد المخزون (0)'}</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setEditorOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isEn ? 'Add New Product' : 'إضافة منتج جديد'}</span>
                  </button>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-8 text-center text-xs text-[#78716C]">
                    {isEn ? 'No products match your filters.' : 'لا توجد منتجات مطابقة لخيارات البحث.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={product.image}
                              alt={product.name}
                              className="w-11 h-11 rounded-lg object-cover border border-[#E7E2D8] dark:border-[#342F2A] shrink-0"
                            />
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                                {product.name}
                              </h3>
                              <p className="text-xs text-[#78716C] dark:text-[#A8A29E] flex flex-wrap items-center gap-1.5">
                                <span>{product.categoryLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span>{product.origin}</span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 tabular-nums">
                                  <Star className="w-3 h-3 text-[#9A6B2F] fill-current" />
                                  <span>{product.rating.toFixed(1)}</span>
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(product);
                                setEditorOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#9A6B2F]" />
                              <span>{isEn ? 'Edit' : 'تعديل'}</span>
                            </button>

                            {confirmDeleteProductId === product.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={savingKey === `del-${product.id}`}
                                  onClick={() => void handleDeleteProduct(product.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  {isEn ? 'Confirm Delete' : 'تأكيد الحذف'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProductId(null)}
                                  className="px-2 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs cursor-pointer"
                                >
                                  {isEn ? 'Cancel' : 'إلغاء'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProductId(product.id)}
                                aria-label={isEn ? `Delete ${product.name}` : `حذف ${product.name}`}
                                className="p-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C] hover:text-red-600 hover:border-red-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                          {product.variants.map((variant) => {
                            const key = `${product.id}-${variant.id}`;
                            const busy = savingKey === key;
                            return (
                              <div
                                key={variant.id}
                                className="py-2 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div>
                                  <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                    {variant.label}
                                  </span>
                                  <span className="text-xs text-[#78716C] dark:text-[#A8A29E] mx-2 tabular-nums">
                                    {formatSAR(variant.price)}
                                  </span>
                                  <span
                                    className={`text-xs font-medium ${
                                      variant.stock === 0
                                        ? 'text-red-600 dark:text-red-400'
                                        : variant.stock <= 3
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {variant.stock === 0
                                      ? isEn
                                        ? 'Out of stock'
                                        : 'نفد المخزون'
                                      : isEn
                                      ? `${variant.stock} in stock`
                                      : `متوفر (${variant.stock})`}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <div className="inline-flex items-center border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg bg-[#FAF8F5] dark:bg-[#141210]">
                                    <button
                                      type="button"
                                      disabled={busy || variant.stock <= 0}
                                      onClick={() => updateStock(product.id, variant.id, variant.stock - 1)}
                                      aria-label={`إنقاص مخزون ${product.name} ${variant.label}`}
                                      className="p-2 hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] disabled:opacity-40 cursor-pointer"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="px-3 text-xs font-bold tabular-nums min-w-[2.25rem] text-center">
                                      {variant.stock}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => updateStock(product.id, variant.id, variant.stock + 1)}
                                      aria-label={`زيادة مخزون ${product.name} ${variant.label}`}
                                      className="p-2 hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] disabled:opacity-40 cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      updateStock(product.id, variant.id, Math.max(10, variant.stock + 5), true)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    <BellRing className="w-3.5 h-3.5 text-[#9A6B2F]" />
                                    <span>{isEn ? 'Restock + Notify' : 'تزويد وإشعار'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. Advanced Orders Management Tab */}
            {activeTab === 'orders' && (
              <div className="space-y-4" data-testid="seller-orders-tab">
                <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-[#78716C] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder={isEn ? 'Search order #, customer, phone, city...' : 'ابحث برقم الطلب أو اسم العميل أو الجوال...'}
                        aria-label={isEn ? 'Search orders' : 'البحث في الطلبات'}
                        className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={filteredOrders.length === 0}
                      onClick={() =>
                        triggerCsvDownload(
                          `aghwar-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                          buildOrdersCsv(filteredOrders)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#9A6B2F]" />
                      <span>{isEn ? 'Export Orders CSV' : 'تصدير الطلبات CSV'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F2EFE9] dark:bg-[#141210] rounded-lg w-fit">
                    <button
                      type="button"
                      onClick={() => setOrderStatusFilter('all')}
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                        orderStatusFilter === 'all'
                          ? 'bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                          : 'text-[#57534E] dark:text-[#A8A29E]'
                      }`}
                    >
                      {isEn ? `All (${orders.length})` : `الكل (${orders.length})`}
                    </button>
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setOrderStatusFilter(opt.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                          orderStatusFilter === opt.value
                            ? 'bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                            : 'text-[#57534E] dark:text-[#A8A29E]'
                        }`}
                      >
                        {isEn ? opt.en : opt.ar}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-8 text-center text-xs text-[#78716C]">
                    {isEn ? 'No matching orders found.' : 'لا توجد طلبات مطابقة حالياً.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredOrders.map((order) => {
                      const expanded = expandedOrderNum === order.orderNumber;
                      return (
                        <div
                          key={order.orderNumber}
                          className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                  #{order.orderNumber}
                                </span>
                                <span className="text-[#78716C]" aria-hidden="true">·</span>
                                <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                  {order.customer.fullName}
                                </span>
                                <span className="text-[#78716C] dark:text-[#A8A29E]">
                                  ({order.customer.city})
                                </span>
                              </div>
                              <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] tabular-nums">
                                {order.items.length} {isEn ? 'items' : 'أصناف'} · {formatSAR(order.total)} ·{' '}
                                {order.paymentLabel} · {new Date(order.createdAt).toLocaleDateString('ar-SA')}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <label htmlFor={`seller-status-${order.orderNumber}`} className="sr-only">
                                حالة الطلب {order.orderNumber}
                              </label>
                              <select
                                id={`seller-status-${order.orderNumber}`}
                                value={order.status}
                                disabled={savingKey === order.orderNumber}
                                onChange={(e) =>
                                  updateOrderStatus(order.orderNumber, e.target.value as OrderStatus)
                                }
                                className="border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5]"
                              >
                                {ORDER_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {isEn ? opt.en : opt.ar}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() =>
                                  setExpandedOrderNum(expanded ? null : order.orderNumber)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <span>{isEn ? 'Details' : 'التفاصيل'}</span>
                                {expanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {expanded && (
                            <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                              <div className="space-y-1.5">
                                <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                  {isEn ? 'Customer & Shipping Address' : 'بيانات العميل والتوصيل'}
                                </p>
                                <p className="text-[#57534E] dark:text-[#D6D3D1] tabular-nums">
                                  {isEn ? 'Phone:' : 'الجوال:'}{' '}
                                  <span dir="ltr">{order.customer.phone}</span>
                                </p>
                                <p className="text-[#57534E] dark:text-[#D6D3D1]">
                                  {isEn ? 'Address:' : 'العنوان:'} {order.customer.city} —{' '}
                                  {order.customer.address}
                                </p>
                                {order.customer.notes && (
                                  <p className="text-[#78716C] dark:text-[#A8A29E]">
                                    {isEn ? 'Notes:' : 'ملاحظات:'} {order.customer.notes}
                                  </p>
                                )}
                                <p className="text-[#78716C] dark:text-[#A8A29E] tabular-nums pt-1">
                                  {isEn ? 'Subtotal:' : 'المنتجات:'} {formatSAR(order.subtotal)} ·{' '}
                                  {isEn ? 'Shipping:' : 'الشحن:'} {formatSAR(order.shippingFee)} ·{' '}
                                  {isEn ? 'VAT (15% incl):' : 'الضريبة المشمولة:'} {formatSAR(order.vatIncluded)}
                                </p>
                              </div>

                              <div className="space-y-1.5">
                                <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                  {isEn ? 'Ordered Items' : 'الأصناف المطلوبة'}
                                </p>
                                <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                                  {order.items.map((item, i) => (
                                    <div key={`${item.productId}-${i}`} className="py-1.5 flex items-center justify-between gap-2 tabular-nums">
                                      <span className="text-[#1C1917] dark:text-[#FAF8F5] truncate">
                                        {item.name} ({item.variantLabel}) × {item.quantity}
                                      </span>
                                      <span className="font-semibold text-[#9A6B2F] dark:text-[#C99449] shrink-0">
                                        {formatSAR(item.price * item.quantity)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* WhatsApp Business Alert Control */}
                              <div className="md:col-span-2 pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                  <MessageCircle className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                      {isEn ? 'WhatsApp Business Alerts' : 'تنبيهات WhatsApp Business'}
                                    </p>
                                    <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                                      {order.whatsappLogs && order.whatsappLogs.length > 0 ? (
                                        <>
                                          {isEn
                                            ? `${order.whatsappLogs.length} alert(s) logged · Latest: ${order.whatsappLogs[0].deliveryStatus}`
                                            : `سُجّل ${order.whatsappLogs.length} تنبيه · آخر حالة: ${
                                                order.whatsappLogs[0].deliveryStatus === 'sent'
                                                  ? 'مرسل عبر API'
                                                  : order.whatsappLogs[0].deliveryStatus === 'failed'
                                                    ? 'تعذر الإرسال'
                                                    : 'جاهز عبر واتساب'
                                              }`}{' '}
                                          ·{' '}
                                          <span dir="ltr">
                                            {formatDisplayWhatsAppPhone(order.whatsappLogs[0].recipientPhone)}
                                          </span>
                                        </>
                                      ) : isEn ? (
                                        'No WhatsApp alert logged yet for this order.'
                                      ) : (
                                        'لم يُسجَّل تنبيه واتساب لهذا الطلب بعد.'
                                      )}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {order.whatsappLogs?.[0]?.waLink && (
                                    <a
                                      href={order.whatsappLogs[0].waLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#15803D] dark:text-[#4ADE80] hover:border-[#15803D] whitespace-nowrap"
                                    >
                                      <span>{isEn ? 'Open WhatsApp' : 'فتح واتساب'}</span>
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    disabled={savingKey === `wa-${order.orderNumber}`}
                                    onClick={() => handleSendWhatsAppAlert(order.orderNumber)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>
                                      {savingKey === `wa-${order.orderNumber}`
                                        ? isEn
                                          ? 'Sending...'
                                          : 'جاري الإرسال...'
                                        : isEn
                                          ? 'Send WhatsApp Alert'
                                          : 'إرسال تنبيه واتساب'}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Payment Management Tab */}
            {activeTab === 'payment' && (
              <SellerPaymentTab
                storeSettings={storeSettings}
                orders={orders}
                language={language}
                onStoreSettingsUpdated={onStoreSettingsUpdated}
                onOrderPaymentUpdated={async (orderNumber, paymentStatus, paymentReference) => {
                  try {
                    const res = await fetch(`/api/orders/${orderNumber}/payment`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ paymentStatus, paymentReference }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error);
                    onOrderUpdated(data.order);
                  } catch (err) {
                    console.error('Payment update error:', err);
                  }
                }}
              />
            )}

            {/* Support Inbox Tab */}
            {activeTab === 'support' && (
              <SellerSupportTab
                tickets={tickets}
                language={language}
                onTicketUpdated={onTicketUpdated}
              />
            )}

            {/* Marketing Hub Tab */}
            {activeTab === 'marketing' && (
              <SellerMarketingTab
                storeSettings={storeSettings}
                language={language}
              />
            )}

            {/* 4. Sales Analytics Tab */}
            {activeTab === 'analytics' && (
              <SellerSalesAnalytics
                orders={orders}
                language={language}
                loadingOrders={loadingOrders}
                onRefreshOrders={onRefreshOrders}
              />
            )}

            {/* 5. Reviews Moderation Tab */}
            {activeTab === 'reviews' && (
              <SellerReviewsTab
                products={products}
                language={language}
                savingKey={savingKey}
                onDeleteReview={handleDeleteReview}
              />
            )}

            {/* 6. Customers & Offers Tab */}
            {activeTab === 'customers' && (
              <div className="space-y-5" data-testid="seller-customers-tab">
                {!authUser ? (
                  <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-6 text-center space-y-4">
                    <ShieldCheck className="w-10 h-10 text-[#9A6B2F] mx-auto" />
                    <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {isEn
                        ? 'Store Owner Sign-In Required'
                        : 'تسجيل دخول مالك المتجر للوصول لقاعدة بيانات العملاء'}
                    </h3>
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1] max-w-md mx-auto leading-relaxed">
                      {isEn
                        ? `Sign in with the verified store owner account (${STORE_OWNER_EMAIL}) via Google or your ADMIN_ACCESS_KEY to view registered subscribers and send promotional offers.`
                        : `لضمان خصوصية بيانات العملاء، يرجى تسجيل الدخول بحساب مالك المتجر (${STORE_OWNER_EMAIL}) عبر Google أو باستخدام مفتاح الإدارة لعرض العملاء وإرسال العروض.`}
                    </p>
                    {adminAuthError && (
                      <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                        {adminAuthError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => void onSignInGoogle()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{isEn ? 'Sign in with Google' : 'تسجيل الدخول بحساب Google'}</span>
                      </button>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setAdminAuthError(null);
                        try {
                          await onSignInAdminKey(adminKeyInput);
                        } catch (err) {
                          setAdminAuthError(err instanceof Error ? err.message : 'تعذر التحقق.');
                        }
                      }}
                      className="max-w-sm mx-auto pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] flex items-center gap-2"
                    >
                      <input
                        type="password"
                        dir="ltr"
                        value={adminKeyInput}
                        onChange={(e) => setAdminKeyInput(e.target.value)}
                        placeholder="ADMIN_ACCESS_KEY"
                        aria-label={isEn ? 'Owner Admin Key' : 'مفتاح الإدارة السري'}
                        className="flex-1 text-right border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#9A6B2F] text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:bg-[#9A6B2F]/10 cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Admin Key' : 'دخول الإدارة'}</span>
                      </button>
                    </form>
                  </div>
                ) : !isAdmin ? (
                  <div className="bg-white dark:bg-[#26221E] border border-amber-300 dark:border-amber-800 rounded-xl p-6 space-y-2 text-xs">
                    <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {isEn
                        ? `Signed in as ${authUser.email} (Customer Account)`
                        : `أنت مسجل حالياً بحساب عميل (${authUser.email})`}
                    </p>
                    <p className="text-[#57534E] dark:text-[#D6D3D1] leading-relaxed">
                      {isEn
                        ? `Customer subscriber lists and offer broadcasting are restricted to the verified admin account (${STORE_OWNER_EMAIL}).`
                        : `الاطلاع على بيانات العملاء وإرسال العروض مقتصر على حساب إدارة المتجر المعتمد (${STORE_OWNER_EMAIL}) لحماية خصوصية المسجلين.`}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* KPI Bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
                        <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                          {isEn ? 'Signed-In Customers' : 'إجمالي العملاء المسجلين'}
                        </p>
                        <p className="text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-1">
                          {customers.length}
                        </p>
                      </div>
                      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
                        <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                          {isEn ? 'Opted-In for Offers' : 'الموافقون على استلام العروض'}
                        </p>
                        <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                          {optedInCount}
                        </p>
                      </div>
                      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
                        <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                          {isEn ? 'Published Offers' : 'العروض المنشورة'}
                        </p>
                        <p className="text-xl font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums mt-1">
                          {offers.length}
                        </p>
                      </div>
                    </div>

                    {/* Create & Broadcast Promotional Offer */}
                    <form
                      onSubmit={handlePublishOfferSubmit}
                      className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Megaphone className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                            {isEn ? 'Broadcast Promotional Offer to Customers' : 'إرسال عرض ترويجي جديد للعملاء'}
                          </h3>
                        </div>
                        <span className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
                          {isEn
                            ? `${matchingRecipients.length} matching subscribers`
                            : `سيصل إلى ${matchingRecipients.length} عميل مطابق`}
                        </span>
                      </div>

                      {offerError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-3 py-2 text-xs text-red-800 dark:text-red-200"
                        >
                          {offerError}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label htmlFor="offer-title" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                            {isEn ? 'Offer Headline' : 'عنوان العرض'}
                          </label>
                          <input
                            id="offer-title"
                            type="text"
                            required
                            maxLength={140}
                            value={offerTitle}
                            onChange={(e) => setOfferTitle(e.target.value)}
                            placeholder="عرض خاص للعملاء المسجلين — خصم 15% على الكمبودي المعتق"
                            className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label htmlFor="offer-message" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                            {isEn ? 'Offer Message' : 'نص الرسالة والتفاصيل'}
                          </label>
                          <textarea
                            id="offer-message"
                            rows={2}
                            required
                            maxLength={600}
                            value={offerMessage}
                            onChange={(e) => setOfferMessage(e.target.value)}
                            placeholder="استمتع بخصم حصري على دهن العود الكمبودي والمجموعة الذهبية."
                            className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                          />
                        </div>

                        <div>
                          <label htmlFor="offer-code" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                            {isEn ? 'Promo Code' : 'كود الخصم'}
                          </label>
                          <input
                            id="offer-code"
                            type="text"
                            dir="ltr"
                            maxLength={32}
                            value={offerCode}
                            onChange={(e) => setOfferCode(e.target.value)}
                            placeholder="AGHWAR15"
                            className="w-full font-mono border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="offer-discount" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                              {isEn ? 'Discount %' : 'نسبة الخصم %'}
                            </label>
                            <input
                              id="offer-discount"
                              type="number"
                              min={0}
                              max={90}
                              value={offerDiscount}
                              onChange={(e) => setOfferDiscount(Number(e.target.value))}
                              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
                            />
                          </div>

                          <div>
                            <label htmlFor="offer-segment" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                              {isEn ? 'Audience Segment' : 'الفئة المستهدفة'}
                            </label>
                            <select
                              id="offer-segment"
                              value={offerSegment}
                              onChange={(e) => setOfferSegment(e.target.value as OfferTargetSegment)}
                              className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-lg px-2.5 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
                            >
                              <option value="all_subscribers">جميع الموافقين على العروض</option>
                              <option value="flash_offers">مهتمي الخصومات السريعة</option>
                              <option value="restock_alerts">مهتمي الأصناف النادرة</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={publishingOffer}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] disabled:opacity-60 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {publishingOffer
                              ? isEn
                                ? 'Publishing...'
                                : 'جاري الإرسال والحفظ...'
                              : isEn
                              ? 'Send Offer Now'
                              : 'إرسال العرض للعملاء'}
                          </span>
                        </button>
                      </div>
                    </form>

                    {/* Registered Customers Directory + Export */}
                    <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                            {isEn ? 'Registered Customers Database' : 'سجل العملاء المسجلين في قاعدة البيانات'}
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={filteredCustomers.length === 0}
                            onClick={() =>
                              triggerCsvDownload(
                                `aghwar-customers-${new Date().toISOString().slice(0, 10)}.csv`,
                                buildCustomersCsv(filteredCustomers)
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] disabled:opacity-40 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-[#9A6B2F]" />
                            <span>{isEn ? 'Export CSV' : 'تصدير CSV'}</span>
                          </button>

                          <a
                            href="/api/cloudflare/export-sql"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F]"
                          >
                            <Database className="w-3.5 h-3.5 text-[#9A6B2F]" />
                            <span>{isEn ? 'SQL Backup' : 'نسخة SQL'}</span>
                          </a>

                          <button
                            type="button"
                            disabled={loadingCustomers}
                            onClick={() => void onRefreshCustomers()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] cursor-pointer"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingCustomers ? 'animate-spin' : ''}`} />
                            <span>{isEn ? 'Refresh' : 'تحديث'}</span>
                          </button>
                        </div>
                      </div>

                      {customers.length > 0 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#78716C] absolute right-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={customerSearch}
                            onChange={(e) => setCustomerSearch(e.target.value)}
                            placeholder={isEn ? 'Filter customers by name, email, city...' : 'بحث في العملاء بالاسم أو البريد أو المدينة...'}
                            aria-label={isEn ? 'Filter customers' : 'تصفية العملاء'}
                            className="w-full pr-9 pl-3 py-2 text-xs rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5]"
                          />
                        </div>
                      )}

                      {filteredCustomers.length === 0 ? (
                        <p className="text-xs text-[#78716C] dark:text-[#A8A29E] py-4 text-center">
                          {loadingCustomers
                            ? isEn
                              ? 'Loading customers from Cloudflare DB...'
                              : 'جاري جلب العملاء من قاعدة بيانات Cloudflare...'
                            : isEn
                            ? 'No customers matched.'
                            : 'لا يوجد عملاء مسجلون مطابقون حالياً.'}
                        </p>
                      ) : (
                        <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                          {filteredCustomers.map((c) => {
                            const stats =
                              customerOrderStats.get(c.email.toLowerCase()) ||
                              customerOrderStats.get(c.phone);
                            return (
                              <div key={c.uid} className="py-3 flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                    {c.displayName || 'عميل'} ·{' '}
                                    <span className="font-normal text-[#78716C] dark:text-[#A8A29E]">{c.email}</span>
                                  </p>
                                  <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-0.5 tabular-nums">
                                    {c.city} {c.phone ? `· ${c.phone}` : ''}
                                    {stats ? ` · ${stats.count} طلبات (${formatSAR(stats.total)})` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    c.marketingOptIn
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-[#78716C]'
                                  }`}
                                >
                                  {c.marketingOptIn ? 'موافق على العروض' : 'غير مشترك بالعروض'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Published Offers History */}
                    {offers.length > 0 && (
                      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
                        <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          {isEn ? 'Published Offer Campaigns' : 'سجل العروض المرسلة'}
                        </h3>
                        <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                          {offers.map((offer) => (
                            <div key={offer.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                  {offer.title}{' '}
                                  {offer.promoCode && (
                                    <span className="font-mono text-[#9A6B2F] dark:text-[#C99449] mx-1">
                                      ({offer.promoCode})
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-0.5">
                                  {offer.message}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => void onToggleOfferActive(offer.id, !offer.active)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 ${
                                  offer.active
                                    ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                    : 'border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C]'
                                }`}
                              >
                                {offer.active ? 'نشط (إيقاف مؤقت)' : 'متوقف (تفعيل)'}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 7. Storefront & App Settings Tab */}
            {activeTab === 'settings' && (
              <SellerStoreSettingsTab
                settings={storeSettings}
                language={language}
                saving={savingSettings}
                onSaveSettings={handleSaveSettings}
                onSendLiveBroadcast={handleSendLiveBroadcast}
              />
            )}

            {/* 8. Gmail Tab */}
            {activeTab === 'gmail' && (
              <SellerGmailPanel
                language={language}
                gmailAccessToken={gmailAccessToken}
                connectedEmail={authUser?.email || null}
                customers={customers}
                onAuthorizeGmail={onAuthorizeGmail || onSignInGoogle}
                onResetGmailToken={onResetGmailToken || (() => {})}
              />
            )}
          </main>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      <SellerProductEditorModal
        key={editingProduct?.id || (editorOpen ? 'new' : 'closed')}
        open={editorOpen}
        editingProduct={editingProduct}
        language={language}
        saving={savingProduct}
        onClose={() => {
          setEditorOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={handleSaveProduct}
      />
    </div>
  );
};
