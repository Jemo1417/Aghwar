import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CatalogSection } from './components/CatalogSection';
import { CraftsmanshipSection } from './components/CraftsmanshipSection';
import { Footer } from './components/Footer';
import { GeminiChatWidget } from './components/GeminiChatWidget';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { NotificationCenterDrawer } from './components/NotificationCenterDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { PolicyModal } from './components/PolicyModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProfileModal } from './components/ProfileModal';
import { ReviewsAndGiftSection } from './components/ReviewsAndGiftSection';
import { SellerPortalModal } from './components/SellerPortalModal';
import { LiveSupportWidget } from './components/LiveSupportWidget';
import { ShareModal } from './components/ShareModal';
import { STORE_PRODUCTS } from './data/products';
import {
  auth,
  authorizeGmailWithGoogle,
  clearGmailAccessToken,
  getGmailAccessToken,
  initGmailAuthListener,
  signInWithGoogle,
  signOutAccount,
} from './lib/firebase';
import {
  createOfferInCloudflare,
  fetchCloudflareSession,
  fetchCustomersFromCloudflare,
  fetchOffersFromCloudflare,
  fetchOrdersFromCloudflare,
  getCloudflareAuthHeaders,
  loginWithEmailToCloudflare,
  loginWithGoogleTokenToCloudflare,
  logoutFromCloudflare,
  saveProfileToCloudflare,
  toggleOfferInCloudflare,
} from './services/cloudflareStore';
import {
  saveCustomerOrderToFirestore,
  saveRestockSubscriptionToFirestore,
  saveUserAccountToFirestore,
  updateOrderStatusInFirestore,
} from './services/firestoreStore';
import {
  CartItem,
  CategoryId,
  CloudAccountUser,
  CustomerSubscriber,
  LiveNotification,
  NotificationPreferences,
  NotificationType,
  OfferCampaign,
  OfferTargetSegment,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  UserProfile,
  SupportTicket,
} from './types/store';
import { STORE_OWNER_EMAIL } from './utils/cloudflareAuth';
import { isOfferVisibleToCustomer } from './utils/commerce';
import { DEFAULT_STORE_SETTINGS, mergeStoreSettings } from './utils/sellerManagement';

const CART_STORAGE_KEY = 'aghwar_oud_cart_v1';
const PREFS_STORAGE_KEY = 'aghwar_oud_notif_prefs_v1';
const PROFILE_STORAGE_KEY = 'aghwar_oud_profile_v1';

const DEFAULT_PREFS: NotificationPreferences = {
  browserPushEnabled: true,
  orderUpdates: true,
  restockAlerts: true,
  flashOffers: true,
  newArrivals: true,
};

const DEFAULT_PROFILE: UserProfile = {
  displayName: '',
  phone: '',
  city: 'الرياض',
  address: '',
  language: 'ar',
  theme: 'light',
  marketingOptIn: true,
};

export default function App() {
  const [products, setProducts] = useState<Product[]>(STORE_PRODUCTS);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [preferences, setPreferences] = useState<NotificationPreferences>(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as NotificationPreferences) : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      return saved ? { ...DEFAULT_PROFILE, ...(JSON.parse(saved) as Partial<UserProfile>) } : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [orders, setOrders] = useState<Order[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([
    {
      id: 'TICK-1024',
      customerName: 'فهد العتيبي',
      customerPhone: '0551234567',
      subject: 'استفسار عن موعد توصيل العود المروكي',
      status: 'new',
      messages: [
        { id: 'm1', sender: 'customer', text: 'السلام عليكم، متى يصل طلب رقم AGH-1042؟', createdAt: new Date().toISOString() },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [sseConnected, setSseConnected] = useState(false);

  const [authUser, setAuthUser] = useState<CloudAccountUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [databaseBackend, setDatabaseBackend] = useState<string>('cloudflare-d1');
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudStatusMessage, setCloudStatusMessage] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerSubscriber[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [gmailAccessToken, setGmailAccessToken] = useState<string | null>(() => getGmailAccessToken());
  const [offers, setOffers] = useState<OfferCampaign[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [shareTargetProduct, setShareTargetProduct] = useState<Product | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingOrderNum, setTrackingOrderNum] = useState<string | undefined>(undefined);
  const [sellerPortalOpen, setSellerPortalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryId>(CategoryId.ALL);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(null);

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const isAdmin = Boolean(authUser?.isAdmin);

  const visibleOffers = useMemo(() => {
    if (isAdmin) return offers;
    return offers.filter(
      (offer) =>
        offer.active &&
        isOfferVisibleToCustomer(
          offer.targetSegment,
          profile.marketingOptIn !== false,
          preferences.flashOffers,
          preferences.restockAlerts
        )
    );
  }, [offers, isAdmin, profile.marketingOptIn, preferences.flashOffers, preferences.restockAlerts]);

  // Apply theme & language direction to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', profile.theme === 'dark');
    root.lang = profile.language;
    root.dir = profile.language === 'en' ? 'ltr' : 'rtl';
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage errors
    }
  }, [preferences]);

  const refreshCloudflareData = useCallback(async (signedInUser: CloudAccountUser | null) => {
    try {
      const [nextOrders, nextOffers] = await Promise.all([
        fetchOrdersFromCloudflare(),
        signedInUser ? fetchOffersFromCloudflare() : Promise.resolve([]),
      ]);
      if (Array.isArray(nextOrders)) {
        setOrders(nextOrders);
      }
      setOffers(Array.isArray(nextOffers) ? nextOffers : []);
    } catch {
      // Safe non-fatal fallback
    }
  }, []);

  // Hydrate existing Cloudflare database session on initial load
  useEffect(() => {
    let active = true;
    fetchCloudflareSession()
      .then((sessionRes) => {
        if (!active) return;
        if (sessionRes.databaseBackend) {
          setDatabaseBackend(sessionRes.databaseBackend);
        }
        if (sessionRes.authenticated && sessionRes.user) {
          setAuthUser(sessionRes.user);
          if (sessionRes.profile) setProfile(sessionRes.profile);
          if (sessionRes.preferences) setPreferences(sessionRes.preferences);
          setCloudStatusMessage(
            sessionRes.profile?.language === 'en'
              ? 'Account synced with Cloudflare database.'
              : 'تمت مزامنة بياناتك مع قاعدة بيانات Cloudflare.'
          );
          void refreshCloudflareData(sessionRes.user);
        } else {
          setAuthUser(null);
          void refreshCloudflareData(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const unsubscribeGmail = initGmailAuthListener((_fbUser, token) => {
      if (active) {
        setGmailAccessToken(token);
      }
    });

    return () => {
      active = false;
      unsubscribeGmail();
    };
  }, [refreshCloudflareData]);

  const handleRefreshCustomers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingCustomers(true);
    try {
      const list = await fetchCustomersFromCloudflare();
      setCustomers(list);
    } finally {
      setLoadingCustomers(false);
    }
  }, [isAdmin]);

  const handleRefreshOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const nextOrders = await fetchOrdersFromCloudflare();
      if (Array.isArray(nextOrders)) {
        setOrders(nextOrders);
      }
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (sellerPortalOpen) {
      void handleRefreshOrders();
      if (isAdmin) {
        void handleRefreshCustomers();
      }
    }
  }, [sellerPortalOpen, isAdmin, handleRefreshCustomers, handleRefreshOrders]);

  // Initial catalog + notifications + SSE notifications subscription
  useEffect(() => {
    fetch('/api/products')
      .then((res) => res.json())
      .then((data: { products?: Product[] }) => {
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
          const slug = new URLSearchParams(window.location.search).get('product');
          if (slug) {
            const match = data.products.find((p) => p.slug === slug);
            if (match) setSelectedProduct(match);
          }
        }
      })
      .catch(() => {});

    fetch('/api/store/settings')
      .then((res) => res.json())
      .then((data: { settings?: Partial<StoreSettings> }) => {
        if (data?.settings) {
          setStoreSettings(mergeStoreSettings(data.settings));
        }
      })
      .catch(() => {});

    fetch('/api/notifications')
      .then((res) => res.json())
      .then((data: { notifications?: LiveNotification[] }) => {
        if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      })
      .catch(() => {});

    const eventSource = new EventSource('/api/notifications/stream');
    eventSource.addEventListener('connected', () => {
      setSseConnected(true);
    });
    eventSource.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as LiveNotification;
        setNotifications((prev) => {
          if (prev.some((n) => n.id === notif.id)) return prev;
          return [notif, ...prev];
        });

        if (notif.orderNumber) {
          void fetchOrdersFromCloudflare().then((list) => setOrders(list));
        }
        if (notif.type === NotificationType.OFFER) {
          void fetchOffersFromCloudflare().then((list) => setOffers(list));
        }

        const prefs = prefsRef.current;
        const allowed =
          (notif.type === NotificationType.ORDER && prefs.orderUpdates) ||
          (notif.type === NotificationType.RESTOCK && prefs.restockAlerts) ||
          (notif.type === NotificationType.OFFER && prefs.flashOffers) ||
          (notif.type === NotificationType.COLLECTION && prefs.newArrivals);

        if (allowed) {
          setToast({ title: notif.title, message: notif.message });
          if (
            prefs.browserPushEnabled &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            new Notification(notif.title, {
              body: notif.message,
              icon: '/pwa-192x192.png',
            });
          }
        }
      } catch {
        // Ignore malformed SSE event
      }
    });

    eventSource.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleSignInEmail = async (input: {
    email: string;
    displayName?: string;
    phone?: string;
    adminKey?: string;
  }) => {
    const result = await loginWithEmailToCloudflare({
      ...input,
      profile: profileRef.current,
      preferences: prefsRef.current,
    });
    setAuthUser(result.user);
    if (result.databaseBackend) setDatabaseBackend(result.databaseBackend);
    setProfile(result.profile);
    setPreferences(result.preferences);
    setCloudStatusMessage(
      result.profile.language === 'en'
        ? 'Account synced with Cloudflare database.'
        : 'تم تسجيل الدخول ومزامنة حسابك في قاعدة بيانات Cloudflare.'
    );
    setToast({
      title: result.profile.language === 'en' ? 'Signed in' : 'تم تسجيل الدخول بنجاح',
      message:
        result.profile.language === 'en'
          ? 'Your profile and orders are stored in Cloudflare.'
          : 'تم حفظ بياناتك في قاعدة بيانات Cloudflare لاستلام العروض والطلبات.',
    });
    await refreshCloudflareData(result.user);
  };

  const handleSignInGoogle = async () => {
    const fbUser = await signInWithGoogle();
    setGmailAccessToken(getGmailAccessToken());
    const idToken = await fbUser.getIdToken();
    const result = await loginWithGoogleTokenToCloudflare({
      idToken,
      photoURL: fbUser.photoURL,
      profile: profileRef.current,
      preferences: prefsRef.current,
    });
    setAuthUser(result.user);
    if (result.databaseBackend) setDatabaseBackend(result.databaseBackend);
    setProfile(result.profile);
    setPreferences(result.preferences);
    setCloudStatusMessage(
      result.profile.language === 'en'
        ? 'Google account synced with Cloudflare database.'
        : 'تمت مزامنة حساب Google مع قاعدة بيانات Cloudflare.'
    );
    setToast({
      title: result.profile.language === 'en' ? 'Signed in' : 'تم تسجيل الدخول بنجاح',
      message:
        result.profile.language === 'en'
          ? 'Your profile and orders are stored in Cloudflare.'
          : 'تم ربط حسابك بقاعدة بيانات Cloudflare لحفظ طلباتك واستلام العروض.',
    });
    await refreshCloudflareData(result.user);
  };

  const handleAuthorizeGmail = async () => {
    const { user: fbUser, accessToken } = await authorizeGmailWithGoogle();
    setGmailAccessToken(accessToken);
    const idToken = await fbUser.getIdToken();
    const result = await loginWithGoogleTokenToCloudflare({
      idToken,
      photoURL: fbUser.photoURL,
      profile: profileRef.current,
      preferences: prefsRef.current,
    });
    setAuthUser(result.user);
    if (result.databaseBackend) setDatabaseBackend(result.databaseBackend);
    await refreshCloudflareData(result.user);
  };

  const handleSignInAdminKey = async (adminKey: string) => {
    await handleSignInEmail({
      email: STORE_OWNER_EMAIL,
      displayName: 'مالك متجر أغوار للعود',
      adminKey,
    });
  };

  const handleSignOut = async () => {
    await Promise.allSettled([logoutFromCloudflare(), signOutAccount()]);
    clearGmailAccessToken();
    setGmailAccessToken(null);
    setAuthUser(null);
    setCustomers([]);
    setOffers([]);
    setCloudStatusMessage(null);
    await refreshCloudflareData(null);
    setToast({
      title: profile.language === 'en' ? 'Signed out' : 'تم تسجيل الخروج',
      message:
        profile.language === 'en'
          ? 'You can sign in again anytime.'
          : 'يمكنك تسجيل الدخول مجدداً في أي وقت.',
    });
  };

  const handleSaveToCloud = async () => {
    if (!authUser) return;
    setCloudSaving(true);
    try {
      const saved = await saveProfileToCloudflare(profile, preferences);
      if (saved.databaseBackend) setDatabaseBackend(saved.databaseBackend);
      setProfile(saved.profile);
      setPreferences(saved.preferences);

      if (auth.currentUser) {
        await saveUserAccountToFirestore(auth.currentUser, profile, preferences).catch(() => {});
      }

      setCloudStatusMessage(
        profile.language === 'en'
          ? 'Saved to Cloudflare database.'
          : 'تم حفظ بياناتك وتفضيلاتك في قاعدة بيانات Cloudflare بنجاح.'
      );
      setToast({
        title: profile.language === 'en' ? 'Profile Synced' : 'تم الحفظ في Cloudflare',
        message:
          profile.language === 'en'
            ? 'Preferences and offer consent updated.'
            : 'تم تحديث بيانات الشحن وموافقة العروض في Cloudflare.',
      });
    } finally {
      setCloudSaving(false);
    }
  };

  const handleAddReview = async (productId: string, input: { rating: number; comment: string }) => {
    const hasPurchased = orders.some(
      (o) =>
        (authUser?.email && o.customerEmail && o.customerEmail.toLowerCase() === authUser.email.toLowerCase()) ||
        o.customer.fullName === profile.displayName
    );
    const userEmail = authUser?.email || profile.displayName || 'عميل المتجر';
    const userName = authUser?.displayName || profile.displayName || 'عميل المتجر';

    // Optimistic update immediately
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const existingReviews = p.reviews || [];
        const newReview = {
          id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userEmail,
          userName,
          rating: input.rating,
          comment: input.comment,
          createdAt: new Date().toISOString(),
          verifiedPurchase: hasPurchased,
        };
        const updatedReviews = [newReview, ...existingReviews];
        const totalRating = updatedReviews.reduce((sum, r) => sum + r.rating, 0);
        const avgRating = Number((totalRating / updatedReviews.length).toFixed(1));
        const updated = {
          ...p,
          reviews: updatedReviews,
          rating: avgRating,
          reviewCount: updatedReviews.length,
        };
        if (selectedProduct?.id === productId) {
          setSelectedProduct(updated);
        }
        return updated;
      })
    );

    try {
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/reviews`, {
        method: 'POST',
        headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          rating: input.rating,
          comment: input.comment,
          userEmail,
          userName,
          verifiedPurchase: hasPurchased,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { product?: Product; products?: Product[] };
        if (Array.isArray(data.products)) {
          setProducts(data.products);
        }
        if (data.product && selectedProduct?.id === productId) {
          setSelectedProduct(data.product);
        }
      }
    } catch {
      // Optimistic review already visible
    }
  };

  const handleAddToCart = (product: Product, variantId: string, quantity = 1) => {
    const variant = product.variants.find((v) => v.id === variantId) || product.variants[0];
    if (variant.stock <= 0) {
      setSelectedProduct(product);
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.variantId === variant.id
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id && item.variantId === variant.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          name: product.name,
          variantLabel: variant.label,
          price: variant.price,
          quantity,
          image: product.image,
        },
      ];
    });

    setToast({
      title: profile.language === 'en' ? 'Added to Bag' : 'تمت الإضافة إلى السلة',
      message: `${product.name} (${variant.label})`,
    });
  };

  const handleUpdateQuantity = (productId: string, variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, variantId: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId))
    );
  };

  const handleSubscribeRestock = async (product: Product, variantId?: string) => {
    const chosenVariant = variantId || product.variants[0].id;
    try {
      await fetch('/api/restock-alerts', {
        method: 'POST',
        headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          productId: product.id,
          variantId: chosenVariant,
          phone: profile.phone || undefined,
        }),
      });
    } catch {
      // Continue cleanly
    }

    if (auth.currentUser) {
      await saveRestockSubscriptionToFirestore(
        auth.currentUser,
        product,
        chosenVariant,
        profile.phone
      ).catch(() => {});
    }

    setToast({
      title: `تم تفعيل التنبيه: ${product.name}`,
      message: authUser
        ? 'تم حفظ اشتراكك في قاعدة بيانات Cloudflare وسيصلك إشعار عند التوفر.'
        : 'سيصلك إشعار فوري عند توفر الكميات أو العروض الجديدة.',
    });
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
    } catch {
      // Optimistic read already applied
    }
  };

  const handleTriggerDemoAlert = async (type: NotificationType) => {
    const payload =
      type === NotificationType.OFFER
        ? {
            type,
            title: 'عرض خاص — المجموعة الذهبية بـ 219 ر.س',
            message: 'احصل على المجموعة الذهبية (كمبودي - كلمنتان - موروكي) بسعر 219 ر.س بدلاً من 299 ر.س.',
          }
        : {
            type,
            title: 'تنبيه توفر فوري — مبخرة الشعر الذكية',
            message: 'توفرت الآن دفعة جديدة من مبخرة الشعر الذكية الإلكترونية بسعر 99 ر.س.',
          };

    await fetch('/api/notifications/trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  };

  const handlePublishOffer = async (input: {
    title: string;
    message: string;
    promoCode: string;
    discountPercent: number;
    targetSegment: OfferTargetSegment;
    recipientCount: number;
  }) => {
    if (!authUser || !isAdmin) return;
    const createdOffer = await createOfferInCloudflare(input);
    setOffers((prev) => [createdOffer, ...prev]);

    try {
      const notifRes = await fetch('/api/notifications');
      const notifJson = (await notifRes.json()) as { notifications?: LiveNotification[] };
      if (Array.isArray(notifJson.notifications)) {
        setNotifications(notifJson.notifications);
      }
    } catch {
      // Non-fatal
    }
  };

  const handleToggleOfferActive = async (offerId: string, active: boolean) => {
    const updated = await toggleOfferInCloudflare(offerId, active);
    setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
  };

  const openShareForProduct = (product: Product | null) => {
    setShareTargetProduct(product);
    setShareModalOpen(true);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadNotifications = notifications.filter((n) => !n.read).length + visibleOffers.length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] transition-colors">
      <Header
        cartCount={cartCount}
        unreadNotifications={unreadNotifications}
        language={profile.language}
        isSignedIn={Boolean(authUser)}
        storeSettings={storeSettings}
        onOpenCart={() => {
          setToast(null);
          setCartOpen(true);
        }}
        onOpenNotifications={() => {
          setToast(null);
          setNotificationsOpen(true);
        }}
        onOpenTracking={() => {
          setTrackingOrderNum(orders[0]?.orderNumber);
          setTrackingOpen(true);
        }}
        onOpenSellerPortal={() => setSellerPortalOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenPolicy={() => setPolicyOpen(true)}
      />

      <main className="flex-1">
        <HeroSection
          language={profile.language}
          storeSettings={storeSettings}
          onSharePromo={() => openShareForProduct(null)}
          onOpenPolicy={() => setPolicyOpen(true)}
        />

        <CatalogSection
          products={products}
          language={profile.language}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onSelectProduct={(p) => setSelectedProduct(p)}
          onQuickAdd={(p, vid) => handleAddToCart(p, vid, 1)}
          onSubscribeRestock={(p) => handleSubscribeRestock(p)}
          onShareProduct={(p) => openShareForProduct(p)}
        />

        <ReviewsAndGiftSection
          language={profile.language}
          onExploreBundles={() => {
            setActiveCategory(CategoryId.BUNDLES);
            document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <CraftsmanshipSection
          language={profile.language}
          onOpenNotifications={() => setNotificationsOpen(true)}
        />
      </main>

      <Footer
        language={profile.language}
        storeSettings={storeSettings}
        onOpenTracking={() => {
          setTrackingOrderNum(orders[0]?.orderNumber);
          setTrackingOpen(true);
        }}
        onOpenSellerPortal={() => setSellerPortalOpen(true)}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onShareStore={() => openShareForProduct(null)}
        onOpenPolicy={() => setPolicyOpen(true)}
      />

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        language={profile.language}
        orders={orders}
        authUser={authUser}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={(p, vid, qty) => handleAddToCart(p, vid, qty)}
        onSubscribeRestock={(p, vid) => handleSubscribeRestock(p, vid)}
        onShareProduct={(p) => openShareForProduct(p)}
        onAddReview={(productId, review) => handleAddReview(productId, review)}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        savedProfile={profile}
        authUserEmail={authUser?.email}
        storeSettings={storeSettings}
        onClose={() => setCartOpen(false)}
        onOpenProfile={() => setProfileOpen(true)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onOrderCreated={(order, updatedProducts) => {
          setOrders((prev) => [order, ...prev]);
          if (updatedProducts) setProducts(updatedProducts);
          setCart([]);
          if (auth.currentUser) {
            void saveCustomerOrderToFirestore(auth.currentUser, order).catch(() => {});
          }
        }}
        onOpenTracking={(orderNum) => {
          setTrackingOrderNum(orderNum);
          setTrackingOpen(true);
        }}
      />

      <OrderTrackingModal
        open={trackingOpen}
        initialOrderNumber={trackingOrderNum}
        orders={orders}
        onClose={() => setTrackingOpen(false)}
        onOrderUpdated={(updated) => {
          setOrders((prev) =>
            prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
          );
        }}
      />

      <SellerPortalModal
        open={sellerPortalOpen}
        products={products}
        orders={orders}
        language={profile.language}
        authUser={authUser}
        isAdmin={isAdmin}
        customers={customers}
        offers={offers}
        storeSettings={storeSettings}
        loadingCustomers={loadingCustomers}
        loadingOrders={loadingOrders}
        onClose={() => setSellerPortalOpen(false)}
        onProductsUpdated={setProducts}
        onStoreSettingsUpdated={setStoreSettings}
        onOrderUpdated={(updated) => {
          setOrders((prev) =>
            prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
          );
        }}
        onOrderStatusCloudSync={async (orderNumber: string, status: OrderStatus) => {
          if (auth.currentUser) {
            await updateOrderStatusInFirestore(orderNumber, status).catch(() => {});
          }
        }}
        onSignInGoogle={handleSignInGoogle}
        onSignInAdminKey={handleSignInAdminKey}
        onRefreshCustomers={handleRefreshCustomers}
        onRefreshOrders={handleRefreshOrders}
        gmailAccessToken={gmailAccessToken}
        onAuthorizeGmail={handleAuthorizeGmail}
        onResetGmailToken={() => {
          clearGmailAccessToken();
          setGmailAccessToken(null);
        }}
        onPublishOffer={handlePublishOffer}
        onToggleOfferActive={handleToggleOfferActive}
        tickets={supportTickets}
        onTicketUpdated={(id, status) =>
          setSupportTickets((prev) =>
            prev.map((t) => (t.id === id ? { ...t, status, updatedAt: new Date().toISOString() } : t))
          )
        }
      />

      <LiveSupportWidget
        onTicketSubmitted={(ticket) => setSupportTickets((prev) => [ticket, ...prev])}
      />

      <ProfileModal
        open={profileOpen}
        profile={profile}
        preferences={preferences}
        authUser={authUser}
        authLoading={!authReady}
        isAdmin={isAdmin}
        cloudSaving={cloudSaving}
        cloudStatusMessage={cloudStatusMessage}
        databaseBackend={databaseBackend}
        onClose={() => setProfileOpen(false)}
        onUpdateProfile={setProfile}
        onUpdatePreferences={setPreferences}
        onSignInEmail={handleSignInEmail}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onSaveToCloud={handleSaveToCloud}
      />

      <ShareModal
        open={shareModalOpen}
        product={shareTargetProduct}
        language={profile.language}
        onClose={() => setShareModalOpen(false)}
      />

      <NotificationCenterDrawer
        open={notificationsOpen}
        notifications={notifications}
        offers={visibleOffers}
        preferences={preferences}
        sseConnected={sseConnected}
        authUser={authUser}
        onClose={() => setNotificationsOpen(false)}
        onOpenProfile={() => setProfileOpen(true)}
        onUpdatePreferences={setPreferences}
        onMarkAllRead={handleMarkAllRead}
        onTriggerDemoAlert={handleTriggerDemoAlert}
      />

      <PolicyModal
        open={policyOpen}
        language={profile.language}
        onClose={() => setPolicyOpen(false)}
      />

      <GeminiChatWidget language={profile.language} />

      {/* Live Toast Feedback positioned cleanly on end side away from drawers & chat launcher */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm rounded-xl bg-[#1C1917] text-[#FAF8F5] border border-[#9A6B2F]/40 px-4 py-3 shadow-xl flex items-start gap-3"
        >
          <BellRing className="w-4 h-4 text-[#C99449] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold">{toast.title}</p>
            <p className="text-xs text-[#D6D3D1] mt-0.5 line-clamp-2">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="إغلاق التنبيه"
            className="text-[#A8A29E] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
