import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { isCloudSqlConfigured } from './src/db/index.ts';
import {
  getOrCreateUser,
  getUsers,
  syncOfferToCloudSql,
  syncOrderToCloudSql,
  updateOrderStatusInCloudSql,
} from './src/db/users.ts';
import { AuthRequest, requireAuth } from './src/middleware/auth.ts';
import {
  buildCloudflareD1SqlDump,
  getActiveCloudflareBackend,
  isCloudflareD1Configured,
  isCloudflareKvConfigured,
  loadStateFromCloudflare,
  markNotificationsReadInCloudflare,
  syncCustomerToCloudflare,
  syncNotificationToCloudflare,
  syncOfferToCloudflare,
  syncOrderStatusToCloudflare,
  syncOrderToCloudflare,
  syncRestockToCloudflare,
  syncSettingsToCloudflare,
} from './src/utils/cloudflareD1Rest.ts';
import { STORE_PRODUCTS } from './src/data/products';
import {
  CartItem,
  CustomerInfo,
  CustomerSubscriber,
  LiveNotification,
  NotificationPreferences,
  NotificationType,
  OfferCampaign,
  OfferTargetSegment,
  Order,
  OrderStatus,
  PaymentMethodId,
  Product,
  StoreSettings,
  UserProfile,
} from './src/types/store';
import {
  deriveUidFromEmail,
  isValidEmailFormat,
  normalizeEmail,
  signCustomerSession,
  STORE_OWNER_EMAIL,
  verifyCustomerSession,
  verifyFirebaseIdTokenRemotely,
} from './src/utils/cloudflareAuth';
import {
  calculateCartSummary,
  calculateTamaraInstallments,
  clampBlueprintString,
  filterCustomersBySegment,
  getPaymentMethodLabel,
  validateOfferCampaignInput,
  validateSaudiPhone,
} from './src/utils/commerce';
import {
  dispatchWhatsAppOrderAlert,
  isWhatsAppCloudConfigured,
  WhatsAppCloudConfig,
} from './src/utils/whatsappBusiness';
import {
  DEFAULT_STORE_SETTINGS,
  mergeStoreSettings,
  ProductDraftInput,
  validateAndBuildProduct,
} from './src/utils/sellerManagement';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const CURRENT_CATALOG_VERSION = 2;

interface PersistedState {
  catalogVersion?: number;
  nextOrderSeq: number;
  products: Product[];
  orders: Order[];
  notifications: LiveNotification[];
  restockSubscriptions: Array<{
    id?: string;
    userId?: string;
    customerEmail?: string;
    productId: string;
    productName?: string;
    variantId: string;
    phone: string;
    createdAt: string;
  }>;
  customers: CustomerSubscriber[];
  offers: OfferCampaign[];
  storeSettings?: StoreSettings;
}

const DEFAULT_STATE: PersistedState = {
  catalogVersion: CURRENT_CATALOG_VERSION,
  nextOrderSeq: 1043,
  products: structuredClone(STORE_PRODUCTS),
  customers: [],
  offers: [],
  storeSettings: { ...DEFAULT_STORE_SETTINGS },
  orders: [
    {
      orderNumber: 'AGH-1042',
      createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      status: OrderStatus.SHIPPED,
      paymentMethod: PaymentMethodId.MADA,
      paymentLabel: 'بطاقة مدى (Mada)',
      customer: {
        fullName: 'عبدالعزيز اليامي',
        phone: '0551234567',
        city: 'الرياض',
        address: 'حي الملقا، طريق أنس بن مالك',
      },
      items: [
        {
          productId: 'comprehensive-bundle-5',
          variantId: 'bundle-5',
          name: 'المجموعة الشاملة | (كمبودي - كلمنتان - موروكي - تايقر - دقة الكلمنتان)',
          variantLabel: 'المجموعة الخماسية الشاملة',
          price: 319,
          quantity: 1,
          image: '/images/salla/1050067606.webp',
        },
        {
          productId: 'misk-alkhitam-quarter-tola',
          variantId: 'quarter-tola',
          name: 'مسك الختام ربع تولة',
          variantLabel: 'ربع تولة (3 مل)',
          price: 59,
          quantity: 1,
          image: '/images/salla/1044926728.webp',
        },
      ],
      subtotal: 378,
      shippingFee: 0,
      codFee: 0,
      vatIncluded: 49.3,
      total: 378,
    },
  ],
  notifications: [
    {
      id: 'notif-seed-1',
      type: NotificationType.COLLECTION,
      title: 'توفرت كامل تشكيلة أغوار العود (16 منتجاً)',
      message: 'تصفح الآن العود الطبيعي المُحسّن، العود الطبيعي، البكجات، المسك، معطرات المنزل، المباخر، وفحم وادي حلفا.',
      createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      read: false,
    },
    {
      id: 'notif-seed-2',
      type: NotificationType.ORDER,
      title: 'تم شحن الطلب #AGH-1042',
      message: 'شحنتك في طريقها إلى مدينة الرياض عبر التوصيل السريع.',
      createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
      read: false,
      orderNumber: 'AGH-1042',
    },
  ],
  restockSubscriptions: [],
};

function loadState(): PersistedState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedState;
      const needsCatalogUpgrade = (parsed.catalogVersion || 1) < CURRENT_CATALOG_VERSION;
      const upgradedState: PersistedState = {
        catalogVersion: CURRENT_CATALOG_VERSION,
        nextOrderSeq: parsed.nextOrderSeq || DEFAULT_STATE.nextOrderSeq,
        products:
          !needsCatalogUpgrade && Array.isArray(parsed.products) && parsed.products.length > 0
            ? parsed.products
            : structuredClone(STORE_PRODUCTS),
        orders: Array.isArray(parsed.orders) ? parsed.orders : DEFAULT_STATE.orders,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : DEFAULT_STATE.notifications,
        restockSubscriptions: Array.isArray(parsed.restockSubscriptions)
          ? parsed.restockSubscriptions
          : [],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        offers: Array.isArray(parsed.offers) ? parsed.offers : [],
        storeSettings: mergeStoreSettings(parsed.storeSettings),
      };
      if (needsCatalogUpgrade) {
        saveState(upgradedState);
      }
      return upgradedState;
    }
  } catch {
    // Fall back cleanly to default state
  }
  return structuredClone(DEFAULT_STATE);
}

function saveState(state: PersistedState): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Non-fatal in read-only filesystems
  }
}

const state = loadState();
const sseClients = new Set<Response>();

function pushNotification(
  input: Omit<LiveNotification, 'id' | 'createdAt' | 'read'>
): LiveNotification {
  const notification: LiveNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    read: false,
    ...input,
  };

  state.notifications = [notification, ...state.notifications].slice(0, 40);
  saveState(state);

  if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
    void syncNotificationToCloudflare(notification, state).catch((err) =>
      console.error('Cloudflare notification sync error:', err)
    );
  }

  const payload = `event: notification\ndata: ${JSON.stringify(notification)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }

  return notification;
}

const STATUS_SEQUENCE: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

const STATUS_ARABIC_LABEL: Record<OrderStatus, string> = {
  [OrderStatus.CONFIRMED]: 'تم تأكيد الطلب واستلام الدفع',
  [OrderStatus.PREPARING]: 'جاري تجهيز الطلب وتغليفه بالعود الفاخر',
  [OrderStatus.SHIPPED]: 'تم تسليم الشحنة لشركة التوصيل المبرد',
  [OrderStatus.DELIVERED]: 'تم تسليم الطلب للعميل بنجاح',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
    try {
      const remote = await loadStateFromCloudflare();
      if (remote) {
        if (typeof remote.nextOrderSeq === 'number') state.nextOrderSeq = remote.nextOrderSeq;
        if (Array.isArray(remote.products) && remote.products.length > 0) state.products = remote.products;
        if (Array.isArray(remote.customers)) state.customers = remote.customers;
        if (Array.isArray(remote.orders) && remote.orders.length > 0) state.orders = remote.orders;
        if (Array.isArray(remote.offers)) state.offers = remote.offers;
        if (Array.isArray(remote.notifications) && remote.notifications.length > 0) {
          state.notifications = remote.notifications;
        }
        if (Array.isArray(remote.restockSubscriptions)) {
          state.restockSubscriptions = remote.restockSubscriptions;
        }
        if (remote.storeSettings) {
          state.storeSettings = mergeStoreSettings(remote.storeSettings);
        }
        saveState(state);
      }
    } catch (err) {
      console.error('Cloudflare initial hydration skipped:', err);
    }
  }

  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  const getSessionFromExpressReq = async (req: Request) => {
    const authHeader = req.headers.authorization;
    let token: string | null = null;
    if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.slice(7).trim() || null;
    } else if (req.headers.cookie) {
      const m = /(?:^|;\s*)aghwar_session=([^;]+)/.exec(req.headers.cookie);
      if (m) {
        try {
          token = decodeURIComponent(m[1]);
        } catch {
          token = m[1];
        }
      }
    }
    return verifyCustomerSession(token, process.env.SESSION_SECRET);
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'aghwar-oud-store',
      runtime: 'node-express',
      databaseBackend: getActiveCloudflareBackend(),
    });
  });

  app.post('/api/customers/login', async (req: Request, res: Response) => {
    const body = req.body as {
      idToken?: string;
      email?: string;
      displayName?: string;
      phone?: string;
      adminKey?: string;
      profile?: Partial<UserProfile>;
      preferences?: Partial<NotificationPreferences>;
    };

    let verifiedEmail = '';
    let resolvedUid = '';
    let provider: 'email' | 'google' = 'email';
    let resolvedName = body?.displayName?.trim() || body?.profile?.displayName?.trim() || '';

    if (body?.idToken) {
      const verified = await verifyFirebaseIdTokenRemotely(
        body.idToken,
        process.env.FIREBASE_PROJECT_ID || 'smart-runner-z5gvv'
      );
      if (!verified) {
        res.status(401).json({ error: 'تعذر التحقق من رمز الدخول السحابي عبر Google.' });
        return;
      }
      verifiedEmail = verified.email;
      resolvedUid = verified.uid;
      provider = 'google';
      resolvedName = resolvedName || verified.name || verifiedEmail.split('@')[0];
    } else if (body?.email) {
      if (!isValidEmailFormat(body.email)) {
        res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
        return;
      }
      verifiedEmail = normalizeEmail(body.email);

      if (verifiedEmail === STORE_OWNER_EMAIL) {
        const expectedKey = process.env.ADMIN_ACCESS_KEY?.trim();
        if (!expectedKey || body.adminKey !== expectedKey) {
          res.status(403).json({
            error:
              'حساب مالك المتجر يتطلب تسجيل الدخول عبر Google للتحقق من الهوية، أو إدخال مفتاح الإدارة (ADMIN_ACCESS_KEY).',
          });
          return;
        }
      }

      resolvedUid = deriveUidFromEmail(verifiedEmail);
      provider = 'email';
      resolvedName = resolvedName || verifiedEmail.split('@')[0];
    } else {
      res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني أو تسجيل الدخول بحساب Google.' });
      return;
    }

    const existing = state.customers.find(
      (c) => normalizeEmail(c.email) === verifiedEmail || c.uid === resolvedUid
    );
    const nowIso = new Date().toISOString();
    const isAdmin = verifiedEmail === STORE_OWNER_EMAIL;

    const subscriber: CustomerSubscriber = existing
      ? {
          ...existing,
          uid: resolvedUid || existing.uid,
          email: verifiedEmail,
          displayName: clampBlueprintString(existing.displayName || resolvedName || 'عميل أغوار', 120),
          phone: clampBlueprintString(existing.phone || body?.phone || body?.profile?.phone || '', 24),
          authProvider: provider,
          updatedAt: nowIso,
        }
      : {
          uid: resolvedUid,
          email: verifiedEmail,
          displayName: clampBlueprintString(resolvedName || 'عميل أغوار', 120),
          phone: clampBlueprintString(body?.phone || body?.profile?.phone || '', 24),
          city: clampBlueprintString(body?.profile?.city || 'الرياض', 80) || 'الرياض',
          address: clampBlueprintString(body?.profile?.address || '', 240),
          language: body?.profile?.language === 'en' ? 'en' : 'ar',
          theme: body?.profile?.theme === 'dark' ? 'dark' : 'light',
          marketingOptIn:
            typeof body?.profile?.marketingOptIn === 'boolean' ? body.profile.marketingOptIn : true,
          orderUpdates:
            typeof body?.preferences?.orderUpdates === 'boolean' ? body.preferences.orderUpdates : true,
          restockAlerts:
            typeof body?.preferences?.restockAlerts === 'boolean' ? body.preferences.restockAlerts : true,
          flashOffers:
            typeof body?.preferences?.flashOffers === 'boolean' ? body.preferences.flashOffers : true,
          newArrivals:
            typeof body?.preferences?.newArrivals === 'boolean' ? body.preferences.newArrivals : true,
          authProvider: provider,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    const idx = state.customers.findIndex(
      (c) => c.uid === subscriber.uid || normalizeEmail(c.email) === normalizeEmail(subscriber.email)
    );
    if (idx >= 0) {
      state.customers[idx] = subscriber;
    } else {
      state.customers = [subscriber, ...state.customers];
    }
    saveState(state);

    if (isCloudSqlConfigured()) {
      await getOrCreateUser(subscriber.uid, subscriber.email, {
        displayName: subscriber.displayName,
        phone: subscriber.phone,
        city: subscriber.city,
        address: subscriber.address,
        marketingOptIn: subscriber.marketingOptIn,
      }).catch((err) => console.error('Cloud SQL user sync error:', err));
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncCustomerToCloudflare(subscriber, state).catch((err) =>
        console.error('Cloudflare customer sync error:', err)
      );
    }

    const sessionToken = await signCustomerSession(
      { uid: subscriber.uid, email: subscriber.email, isAdmin, provider },
      process.env.SESSION_SECRET
    );

    res.setHeader(
      'Set-Cookie',
      `aghwar_session=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`
    );
    res.json({
      sessionToken,
      databaseBackend: getActiveCloudflareBackend(),
      user: {
        uid: subscriber.uid,
        email: subscriber.email,
        displayName: subscriber.displayName,
        provider,
        isAdmin,
      },
      profile: {
        displayName: subscriber.displayName,
        phone: subscriber.phone,
        city: subscriber.city,
        address: subscriber.address,
        language: subscriber.language,
        theme: subscriber.theme,
        marketingOptIn: subscriber.marketingOptIn,
      },
      preferences: {
        browserPushEnabled: true,
        orderUpdates: subscriber.orderUpdates,
        restockAlerts: subscriber.restockAlerts,
        flashOffers: subscriber.flashOffers,
        newArrivals: subscriber.newArrivals,
      },
      subscriber,
    });
  });

  app.get('/api/customers/me', async (req: Request, res: Response) => {
    const databaseBackend = getActiveCloudflareBackend();
    const session = await getSessionFromExpressReq(req);
    if (!session) {
      res.json({ authenticated: false, user: null, databaseBackend });
      return;
    }
    const existing = state.customers.find(
      (c) => c.uid === session.uid || normalizeEmail(c.email) === normalizeEmail(session.email)
    );
    if (!existing) {
      res.json({ authenticated: false, user: null, databaseBackend });
      return;
    }
    res.json({
      authenticated: true,
      databaseBackend,
      user: {
        uid: existing.uid,
        email: existing.email,
        displayName: existing.displayName,
        provider: existing.authProvider || session.provider,
        isAdmin: normalizeEmail(existing.email) === STORE_OWNER_EMAIL && session.isAdmin,
      },
      profile: {
        displayName: existing.displayName,
        phone: existing.phone,
        city: existing.city,
        address: existing.address,
        language: existing.language,
        theme: existing.theme,
        marketingOptIn: existing.marketingOptIn,
      },
      preferences: {
        browserPushEnabled: true,
        orderUpdates: existing.orderUpdates,
        restockAlerts: existing.restockAlerts,
        flashOffers: existing.flashOffers,
        newArrivals: existing.newArrivals,
      },
      subscriber: existing,
    });
  });

  app.post('/api/customers/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', 'aghwar_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ ok: true });
  });

  app.put('/api/customers/profile', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    if (!session) {
      res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً لحفظ البيانات.' });
      return;
    }
    const body = req.body as {
      profile?: Partial<UserProfile>;
      preferences?: Partial<NotificationPreferences>;
    };

    const idx = state.customers.findIndex(
      (c) => c.uid === session.uid || normalizeEmail(c.email) === normalizeEmail(session.email)
    );
    const existing = idx >= 0 ? state.customers[idx] : undefined;
    const nowIso = new Date().toISOString();

    const updated: CustomerSubscriber = {
      uid: existing?.uid || session.uid,
      email: existing?.email || session.email,
      displayName: clampBlueprintString(body?.profile?.displayName ?? existing?.displayName ?? 'عميل أغوار', 120),
      phone: clampBlueprintString(body?.profile?.phone ?? existing?.phone ?? '', 24),
      city: clampBlueprintString(body?.profile?.city ?? existing?.city ?? 'الرياض', 80) || 'الرياض',
      address: clampBlueprintString(body?.profile?.address ?? existing?.address ?? '', 240),
      language:
        body?.profile?.language === 'en'
          ? 'en'
          : body?.profile?.language === 'ar'
          ? 'ar'
          : existing?.language || 'ar',
      theme:
        body?.profile?.theme === 'dark'
          ? 'dark'
          : body?.profile?.theme === 'light'
          ? 'light'
          : existing?.theme || 'light',
      marketingOptIn:
        typeof body?.profile?.marketingOptIn === 'boolean'
          ? body.profile.marketingOptIn
          : existing?.marketingOptIn ?? true,
      orderUpdates:
        typeof body?.preferences?.orderUpdates === 'boolean'
          ? body.preferences.orderUpdates
          : existing?.orderUpdates ?? true,
      restockAlerts:
        typeof body?.preferences?.restockAlerts === 'boolean'
          ? body.preferences.restockAlerts
          : existing?.restockAlerts ?? true,
      flashOffers:
        typeof body?.preferences?.flashOffers === 'boolean'
          ? body.preferences.flashOffers
          : existing?.flashOffers ?? true,
      newArrivals:
        typeof body?.preferences?.newArrivals === 'boolean'
          ? body.preferences.newArrivals
          : existing?.newArrivals ?? true,
      authProvider: existing?.authProvider || session.provider,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (idx >= 0) {
      state.customers[idx] = updated;
    } else {
      state.customers = [updated, ...state.customers];
    }
    saveState(state);

    if (isCloudSqlConfigured()) {
      await getOrCreateUser(updated.uid, updated.email, {
        displayName: updated.displayName,
        phone: updated.phone,
        city: updated.city,
        address: updated.address,
        marketingOptIn: updated.marketingOptIn,
      }).catch((err) => console.error('Cloud SQL user sync error:', err));
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncCustomerToCloudflare(updated, state).catch((err) =>
        console.error('Cloudflare profile sync error:', err)
      );
    }

    res.json({
      ok: true,
      databaseBackend: getActiveCloudflareBackend(),
      subscriber: updated,
      profile: {
        displayName: updated.displayName,
        phone: updated.phone,
        city: updated.city,
        address: updated.address,
        language: updated.language,
        theme: updated.theme,
        marketingOptIn: updated.marketingOptIn,
      },
      preferences: {
        browserPushEnabled: true,
        orderUpdates: updated.orderUpdates,
        restockAlerts: updated.restockAlerts,
        flashOffers: updated.flashOffers,
        newArrivals: updated.newArrivals,
      },
    });
  });

  app.get('/api/customers', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      res.status(403).json({ error: 'الوصول لقاعدة بيانات العملاء مقصور على مالك المتجر.' });
      return;
    }
    res.json({ customers: state.customers, databaseBackend: getActiveCloudflareBackend() });
  });

  app.get('/api/cloudflare/export-sql', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      res.status(403).json({ error: 'تصدير قاعدة بيانات Cloudflare مقصور على مالك المتجر.' });
      return;
    }
    const sqlDump = buildCloudflareD1SqlDump(state);
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="aghwar-cloudflare-backup.sql"'
    );
    res.send(sqlDump);
  });

  app.get('/api/sql/users', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await getUsers();
      res.json({ users: rows });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch users' });
    }
  });

  app.get('/api/offers', async (req: Request, res: Response) => {
    const databaseBackend = getActiveCloudflareBackend();
    const session = await getSessionFromExpressReq(req);
    const isAdmin = Boolean(
      session && session.isAdmin && normalizeEmail(session.email) === STORE_OWNER_EMAIL
    );
    if (isAdmin) {
      res.json({ offers: state.offers, databaseBackend });
      return;
    }
    if (!session) {
      res.json({ offers: [], databaseBackend });
      return;
    }
    res.json({ offers: state.offers.filter((o) => o.active), databaseBackend });
  });

  app.post('/api/offers', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      res.status(403).json({ error: 'إرسال العروض الترويجية مقصور على مالك المتجر.' });
      return;
    }
    const body = req.body as {
      title?: string;
      message?: string;
      promoCode?: string;
      discountPercent?: number;
      targetSegment?: OfferTargetSegment;
    };
    const validation = validateOfferCampaignInput({
      title: body?.title || '',
      message: body?.message || '',
      promoCode: body?.promoCode || '',
      discountPercent: Number(body?.discountPercent ?? 0),
    });
    if (!validation.valid) {
      res.status(400).json({ error: validation.error || 'بيانات العرض غير صالحة.' });
      return;
    }

    const segment: OfferTargetSegment =
      body?.targetSegment === 'flash_offers' || body?.targetSegment === 'restock_alerts'
        ? body.targetSegment
        : 'all_subscribers';
    const recipientCount = filterCustomersBySegment(state.customers, segment).length;
    const promoCode = clampBlueprintString((body?.promoCode || '').toUpperCase(), 32);

    const offer: OfferCampaign = {
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: clampBlueprintString(body?.title || '', 140),
      message: clampBlueprintString(body?.message || '', 600),
      promoCode,
      discountPercent: Math.max(0, Math.min(90, Math.round(Number(body?.discountPercent) || 0))),
      targetSegment: segment,
      recipientCount,
      active: true,
      createdByUid: session.uid,
      createdAt: new Date().toISOString(),
    };

    state.offers = [offer, ...state.offers].slice(0, 100);
    saveState(state);

    if (isCloudSqlConfigured()) {
      await syncOfferToCloudSql(offer).catch((err) =>
        console.error('Cloud SQL offer sync error:', err)
      );
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncOfferToCloudflare(offer, state).catch((err) =>
        console.error('Cloudflare offer sync error:', err)
      );
    }

    const notification = pushNotification({
      type: NotificationType.OFFER,
      title: offer.title,
      message: offer.promoCode ? `${offer.message} — كود الخصم: ${offer.promoCode}` : offer.message,
    });

    res.status(201).json({ offer, notification, databaseBackend: getActiveCloudflareBackend() });
  });

  app.patch('/api/offers/:id', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      res.status(403).json({ error: 'تعديل العروض مقصور على مالك المتجر.' });
      return;
    }
    const offerId = decodeURIComponent(req.params.id || '');
    const target = state.offers.find((o) => o.id === offerId);
    if (!target) {
      res.status(404).json({ error: 'العرض غير موجود.' });
      return;
    }
    const body = req.body as { active?: boolean };
    target.active = typeof body?.active === 'boolean' ? body.active : !target.active;
    saveState(state);

    if (isCloudSqlConfigured()) {
      await syncOfferToCloudSql(target).catch((err) =>
        console.error('Cloud SQL offer update error:', err)
      );
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncOfferToCloudflare(target, state).catch((err) =>
        console.error('Cloudflare offer update error:', err)
      );
    }

    res.json({ offer: target, databaseBackend: getActiveCloudflareBackend() });
  });

  app.get('/api/products', (_req: Request, res: Response) => {
    res.json({ products: state.products });
  });

  app.get('/api/orders', async (req: Request, res: Response) => {
    const databaseBackend = getActiveCloudflareBackend();
    const session = await getSessionFromExpressReq(req);
    if (session?.isAdmin && normalizeEmail(session.email) === STORE_OWNER_EMAIL) {
      res.json({ orders: state.orders, databaseBackend });
      return;
    }
    if (session) {
      const myOrders = state.orders.filter(
        (o) =>
          o.userId === session.uid ||
          (o.customerEmail && normalizeEmail(o.customerEmail) === normalizeEmail(session.email)) ||
          o.orderNumber === 'AGH-1042'
      );
      res.json({ orders: myOrders, databaseBackend });
      return;
    }
    res.json({ orders: state.orders, databaseBackend });
  });

  app.get('/api/orders/:orderNumber', (req: Request, res: Response) => {
    const cleanNum = String(req.params.orderNumber || '').replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      res.status(404).json({ error: 'لم يتم العثور على طلب بهذا الرقم.' });
      return;
    }
    res.json({ order });
  });

  const getWhatsAppConfig = (storeName?: string): WhatsAppCloudConfig => ({
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME,
    templateLang: process.env.WHATSAPP_TEMPLATE_LANG || 'ar',
    storeName: storeName || mergeStoreSettings(state.storeSettings).storeNameAr,
    appUrl: process.env.APP_URL,
  });

  app.get('/api/whatsapp/status', (_req: Request, res: Response) => {
    const cfg = getWhatsAppConfig();
    res.json({
      configured: isWhatsAppCloudConfigured(cfg),
      apiVersion: cfg.apiVersion || 'v21.0',
      templateConfigured: Boolean(cfg.templateName?.trim()),
    });
  });

  app.post('/api/orders', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    const body = req.body as {
      items?: CartItem[];
      customer?: CustomerInfo;
      paymentMethod?: PaymentMethodId;
      whatsappOptIn?: boolean;
    };

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'السلة فارغة. يرجى إضافة منتجات قبل إتمام الطلب.' });
      return;
    }

    const customer = body.customer;
    if (
      !customer ||
      !customer.fullName?.trim() ||
      !customer.city?.trim() ||
      !customer.address?.trim() ||
      !validateSaudiPhone(customer.phone || '')
    ) {
      res.status(400).json({ error: 'يرجى التحقق من اكتمال بيانات العميل ورقم الجوال السعودي.' });
      return;
    }

    const paymentMethod = body.paymentMethod || PaymentMethodId.MADA;
    const whatsappOptIn = body.whatsappOptIn !== false;

    const verifiedItems: CartItem[] = [];
    for (const item of body.items) {
      const product = state.products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      if (!product || !variant) {
        res.status(400).json({ error: 'أحد المنتجات في السلة غير متوفر حالياً.' });
        return;
      }
      const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      if (variant.stock < qty) {
        res.status(400).json({
          error: `الكمية المطلوبة من ${product.name} (${variant.label}) تتجاوز المخزون المتاح (${variant.stock}).`,
        });
        return;
      }
      verifiedItems.push({
        productId: product.id,
        variantId: variant.id,
        name: product.name,
        variantLabel: variant.label,
        price: variant.price,
        quantity: qty,
        image: product.image,
      });
    }

    // Decrement authoritative stock
    for (const item of verifiedItems) {
      const product = state.products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      if (variant) {
        variant.stock = Math.max(0, variant.stock - item.quantity);
      }
    }

    const activeSettings = mergeStoreSettings(state.storeSettings);
    const summary = calculateCartSummary(verifiedItems, paymentMethod, {
      freeShippingThreshold: activeSettings.freeShippingThreshold,
      standardShippingFee: activeSettings.standardShippingFee,
      codSurchargeFee: activeSettings.codSurchargeFee,
    });
    const orderNumber = `AGH-${state.nextOrderSeq++}`;
    const installments =
      paymentMethod === PaymentMethodId.TAMARA
        ? calculateTamaraInstallments(summary.total, 4)
        : undefined;

    const order: Order = {
      orderNumber,
      userId: session?.uid,
      customerEmail: session?.email,
      createdAt: new Date().toISOString(),
      status: OrderStatus.CONFIRMED,
      paymentMethod,
      paymentLabel: getPaymentMethodLabel(paymentMethod),
      whatsappOptIn,
      whatsappLogs: [],
      customer: {
        fullName: customer.fullName.trim(),
        phone: customer.phone.trim(),
        city: customer.city.trim(),
        address: customer.address.trim(),
        notes: customer.notes?.trim() || '',
      },
      items: verifiedItems,
      subtotal: summary.subtotal,
      shippingFee: summary.shippingFee,
      codFee: summary.codFee,
      vatIncluded: summary.vatIncluded,
      total: summary.total,
      installments,
    };

    const whatsappAlert = whatsappOptIn
      ? await dispatchWhatsAppOrderAlert(
          order,
          'order_confirmed',
          getWhatsAppConfig(activeSettings.storeNameAr)
        )
      : undefined;

    if (whatsappAlert) {
      order.whatsappLogs = [whatsappAlert];
    }

    state.orders = [order, ...state.orders].slice(0, 50);
    saveState(state);

    if (isCloudSqlConfigured()) {
      await syncOrderToCloudSql(order).catch((err) =>
        console.error('Cloud SQL order sync error:', err)
      );
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncOrderToCloudflare(order, state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare order sync error:', err)
      );
    }

    pushNotification({
      type: NotificationType.ORDER,
      title: `تم تأكيد الطلب #${orderNumber}`,
      message: `شكراً ${order.customer.fullName}، تم استلام طلبك بقيمة ${order.total} ر.س عبر ${order.paymentLabel}.`,
      orderNumber,
    });

    setTimeout(() => {
      void (async () => {
        const target = state.orders.find((o) => o.orderNumber === orderNumber);
        if (target && target.status === OrderStatus.CONFIRMED) {
          target.status = OrderStatus.PREPARING;
          if (target.whatsappOptIn !== false) {
            const prepAlert = await dispatchWhatsAppOrderAlert(
              target,
              'status_update',
              getWhatsAppConfig(activeSettings.storeNameAr)
            );
            target.whatsappLogs = [prepAlert, ...(target.whatsappLogs || [])].slice(0, 10);
          }
          saveState(state);
          if (isCloudSqlConfigured()) {
            void updateOrderStatusInCloudSql(orderNumber, OrderStatus.PREPARING).catch((err) =>
              console.error('Cloud SQL order status sync error:', err)
            );
          }
          if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
            void syncOrderStatusToCloudflare(orderNumber, OrderStatus.PREPARING, state).catch((err) =>
              console.error('Cloudflare order status sync error:', err)
            );
          }
          pushNotification({
            type: NotificationType.ORDER,
            title: `تحديث فوري للطلب #${orderNumber}`,
            message: STATUS_ARABIC_LABEL[OrderStatus.PREPARING],
            orderNumber,
          });
        }
      })();
    }, 4000);

    res.status(201).json({
      order,
      products: state.products,
      whatsappAlert,
      databaseBackend: getActiveCloudflareBackend(),
    });
  });

  app.patch('/api/orders/:orderNumber/status', async (req: Request, res: Response) => {
    const cleanNum = String(req.params.orderNumber || '').replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }

    const body = req.body as { status?: OrderStatus };
    if (body.status && STATUS_SEQUENCE.includes(body.status)) {
      order.status = body.status;
    } else {
      const currentIdx = STATUS_SEQUENCE.indexOf(order.status);
      const nextIdx = Math.min(STATUS_SEQUENCE.length - 1, currentIdx + 1);
      order.status = STATUS_SEQUENCE[nextIdx];
    }
    const whatsappAlert =
      order.whatsappOptIn !== false
        ? await dispatchWhatsAppOrderAlert(order, 'status_update', getWhatsAppConfig())
        : undefined;

    if (whatsappAlert) {
      order.whatsappLogs = [whatsappAlert, ...(order.whatsappLogs || [])].slice(0, 10);
    }

    saveState(state);

    if (isCloudSqlConfigured()) {
      await updateOrderStatusInCloudSql(order.orderNumber, order.status).catch((err) =>
        console.error('Cloud SQL order status update error:', err)
      );
    }

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncOrderStatusToCloudflare(order.orderNumber, order.status, state).catch((err) =>
        console.error('Cloudflare order status update error:', err)
      );
    }

    const notification = pushNotification({
      type: NotificationType.ORDER,
      title: `تحديث الطلب #${order.orderNumber}`,
      message: STATUS_ARABIC_LABEL[order.status],
      orderNumber: order.orderNumber,
    });

    res.json({ order, notification, whatsappAlert });
  });

  // On-demand WhatsApp Business API trigger for order confirmation or shipping updates
  app.post('/api/orders/:orderNumber/whatsapp-notify', async (req: Request, res: Response) => {
    const cleanNum = String(req.params.orderNumber || '').replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }

    const body = (req.body || {}) as { event?: 'order_confirmed' | 'status_update' };
    const event =
      body.event === 'order_confirmed' || body.event === 'status_update'
        ? body.event
        : order.status === OrderStatus.CONFIRMED
        ? 'order_confirmed'
        : 'status_update';

    const whatsappAlert = await dispatchWhatsAppOrderAlert(order, event, getWhatsAppConfig());
    order.whatsappLogs = [whatsappAlert, ...(order.whatsappLogs || [])].slice(0, 10);
    saveState(state);

    res.json({ order, whatsappAlert });
  });

  // Seller authentication endpoint
  app.post('/api/seller/auth', (req: Request, res: Response) => {
    const { passcode } = req.body as { passcode?: string };
    const expectedKey = process.env.ADMIN_ACCESS_KEY?.trim() || 'aghwar2026';
    const storePasscode = state.storeSettings?.sellerPasscodeHash || expectedKey;

    if (!passcode || (passcode.trim() !== expectedKey && passcode.trim() !== storePasscode)) {
      res.status(401).json({ error: 'كلمة دخول البائع غير صحيحة.' });
      return;
    }
    res.json({ success: true, token: 'aghwar-seller-auth-token-ok' });
  });

  // Seller payment status update endpoint
  app.patch('/api/orders/:orderNumber/payment', async (req: Request, res: Response) => {
    const cleanNum = String(req.params.orderNumber || '').replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }

    const { paymentStatus, paymentReference } = req.body as {
      paymentStatus?: 'paid' | 'pending_transfer' | 'cod_pending' | 'refunded' | 'failed';
      paymentReference?: string;
    };

    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }
    if (typeof paymentReference === 'string') {
      order.paymentReference = paymentReference.trim();
    }
    order.paymentUpdatedAt = new Date().toISOString();
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare payment sync error:', err)
      );
    }

    res.json({ order });
  });

  // Seller inventory update endpoint
  app.patch('/api/seller/inventory', async (req: Request, res: Response) => {
    const { productId, variantId, stock, notifyRestock } = req.body as {
      productId?: string;
      variantId?: string;
      stock?: number;
      notifyRestock?: boolean;
    };

    const product = state.products.find((p) => p.id === productId);
    const variant = product?.variants.find((v) => v.id === variantId);
    if (!product || !variant || typeof stock !== 'number' || Number.isNaN(stock)) {
      res.status(400).json({ error: 'بيانات تحديث المخزون غير صالحة.' });
      return;
    }

    const previousStock = variant.stock;
    variant.stock = Math.max(0, Math.floor(stock));
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare inventory sync error:', err)
      );
    }

    if ((previousStock === 0 && variant.stock > 0) || notifyRestock) {
      pushNotification({
        type: NotificationType.RESTOCK,
        title: `تحديث المخزون: ${product.name}`,
        message: `توفر الآن ${variant.stock} عبوة من (${variant.label}) في المتجر.`,
      });
    }

    res.json({ product, products: state.products });
  });

  // Seller: Store Settings & Storefront Control
  app.get('/api/store/settings', (_req: Request, res: Response) => {
    res.json({
      settings: mergeStoreSettings(state.storeSettings),
      databaseBackend: getActiveCloudflareBackend(),
    });
  });

  app.put('/api/seller/settings', async (req: Request, res: Response) => {
    const incoming = req.body as Partial<StoreSettings>;
    state.storeSettings = mergeStoreSettings({
      ...mergeStoreSettings(state.storeSettings),
      ...(incoming || {}),
    });
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare settings sync error:', err)
      );
    }

    res.json({
      settings: state.storeSettings,
      databaseBackend: getActiveCloudflareBackend(),
    });
  });

  // Seller: Create New Product
  app.post('/api/seller/products', async (req: Request, res: Response) => {
    const body = req.body as ProductDraftInput;
    const result = validateAndBuildProduct(body);
    if (!result.valid) {
      res.status(400).json({ error: result.error });
      return;
    }

    state.products = [result.product, ...state.products];
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare product create sync error:', err)
      );
    }

    pushNotification({
      type: NotificationType.COLLECTION,
      title: `إضافة منتج جديد: ${result.product.name}`,
      message: `توفر الآن في متجر أغوار العود بسعر يبدأ من ${result.product.variants[0]?.price ?? 0} ر.س.`,
    });

    res.status(201).json({ product: result.product, products: state.products });
  });

  // Seller: Update Existing Product
  app.put('/api/seller/products/:id', async (req: Request, res: Response) => {
    const productId = decodeURIComponent(req.params.id || '');
    const existing = state.products.find((p) => p.id === productId);
    if (!existing) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }

    const body = req.body as ProductDraftInput;
    const result = validateAndBuildProduct(body, existing);
    if (!result.valid) {
      res.status(400).json({ error: result.error });
      return;
    }

    state.products = state.products.map((p) => (p.id === productId ? result.product : p));
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare product update sync error:', err)
      );
    }

    res.json({ product: result.product, products: state.products });
  });

  // Seller: Delete Product
  app.delete('/api/seller/products/:id', async (req: Request, res: Response) => {
    const productId = decodeURIComponent(req.params.id || '');
    const exists = state.products.some((p) => p.id === productId);
    if (!exists) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    state.products = state.products.filter((p) => p.id !== productId);
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare product delete sync error:', err)
      );
    }

    res.json({ products: state.products });
  });

  // Persist customer product reviews
  app.post('/api/products/:id/reviews', async (req: Request, res: Response) => {
    const productId = decodeURIComponent(req.params.id || '');
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const body = req.body as {
      rating?: number;
      comment?: string;
      userEmail?: string;
      userName?: string;
      verifiedPurchase?: boolean;
    };
    const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating) || 5)));
    const comment = clampBlueprintString(body?.comment || '', 600);
    if (!comment) {
      res.status(400).json({ error: 'يرجى كتابة تعليق التقييم.' });
      return;
    }
    const review = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userEmail: clampBlueprintString(body?.userEmail || 'عميل المتجر', 160),
      userName: clampBlueprintString(body?.userName || 'عميل المتجر', 120),
      rating,
      comment,
      createdAt: new Date().toISOString(),
      verifiedPurchase: Boolean(body?.verifiedPurchase),
    };
    const nextReviews = [review, ...(product.reviews || [])];
    product.reviews = nextReviews;
    product.reviewCount = nextReviews.length;
    product.rating = Number(
      (nextReviews.reduce((sum, r) => sum + r.rating, 0) / nextReviews.length).toFixed(1)
    );
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare review sync error:', err)
      );
    }

    res.status(201).json({ product, products: state.products, review });
  });

  // Seller: Moderate / Delete Product Review
  app.delete('/api/seller/reviews/:productId/:reviewId', async (req: Request, res: Response) => {
    const productId = decodeURIComponent(req.params.productId || '');
    const reviewId = decodeURIComponent(req.params.reviewId || '');
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }
    const nextReviews = (product.reviews || []).filter((r) => r.id !== reviewId);
    product.reviews = nextReviews;
    product.reviewCount = nextReviews.length;
    product.rating =
      nextReviews.length > 0
        ? Number((nextReviews.reduce((sum, r) => sum + r.rating, 0) / nextReviews.length).toFixed(1))
        : 5;
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncSettingsToCloudflare(state.nextOrderSeq, state.products, state).catch((err) =>
        console.error('Cloudflare review delete sync error:', err)
      );
    }

    res.json({ product, products: state.products });
  });

  app.get('/api/notifications', (_req: Request, res: Response) => {
    res.json({ notifications: state.notifications });
  });

  app.post('/api/notifications/read-all', async (_req: Request, res: Response) => {
    state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    saveState(state);
    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await markNotificationsReadInCloudflare(state).catch((err) =>
        console.error('Cloudflare read-all sync error:', err)
      );
    }
    res.json({ notifications: state.notifications });
  });

  app.post('/api/notifications/trigger', (req: Request, res: Response) => {
    const { type, title, message } = req.body as {
      type?: NotificationType;
      title?: string;
      message?: string;
    };

    const notif = pushNotification({
      type: type || NotificationType.RESTOCK,
      title: title || 'تنبيه توفر فوري — مبخرة الشعر الذكية',
      message: message || 'توفرت الآن دفعة جديدة من مبخرة الشعر الذكية المحمولة مع منفذ شحن في المتجر.',
    });

    res.status(201).json({ notification: notif });
  });

  app.post('/api/restock-alerts', async (req: Request, res: Response) => {
    const session = await getSessionFromExpressReq(req);
    const { productId, variantId, phone } = req.body as {
      productId?: string;
      variantId?: string;
      phone?: string;
    };

    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      res.status(404).json({ error: 'المنتج غير موجود.' });
      return;
    }

    const chosenVariant = variantId || product.variants[0].id;
    const restockRecord = {
      id: `${session?.uid || 'guest'}-${product.id}-${chosenVariant}-${Date.now()}`,
      userId: session?.uid,
      customerEmail: session?.email,
      productId: product.id,
      productName: product.name,
      variantId: chosenVariant,
      phone: phone || 'web-subscriber',
      createdAt: new Date().toISOString(),
    };
    state.restockSubscriptions.push(restockRecord);
    saveState(state);

    if (isCloudflareD1Configured() || isCloudflareKvConfigured()) {
      await syncRestockToCloudflare(restockRecord, state).catch((err) =>
        console.error('Cloudflare restock sync error:', err)
      );
    }

    const notification = pushNotification({
      type: NotificationType.RESTOCK,
      title: `تم تفعيل التنبيه اللحظي: ${product.name}`,
      message: 'سيصلك إشعار فوري فور توفر كميات جديدة أو نزول عروض خاصة على هذا الصنف.',
    });

    res.status(201).json({ ok: true, notification, databaseBackend: getActiveCloudflareBackend() });
  });

  // Server-side Gemini Chatbot Endpoint
  app.post('/api/chat', async (req: Request, res: Response) => {
    const { message, history, language } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      language?: 'ar' | 'en';
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: 'الرسالة مطلوبة.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          language === 'en'
            ? 'Gemini API key is not configured in environment secrets.'
            : 'خدمة المساعد الذكي غير مهيأة بمفتاح GEMINI_API_KEY في إعدادات الأسرار.',
      });
      return;
    }

    const catalogSummary = state.products
      .map(
        (p) =>
          `- ${p.name} (${p.categoryLabel}, ${p.origin}): ${p.variants
            .map((v) => `${v.label} = ${v.price} ر.س (المتوفر: ${v.stock})`)
            .join(' | ')}`
      )
      .join('\n');

    const systemInstruction = `You are the luxury oud and fragrance concierge for "أغوار العود (Aghwar Oud)", a Saudi boutique licensed under Freelance Document FL-873848690 (WhatsApp support: +966596520350).
Respond warmly, concisely, and helpfully in ${language === 'en' ? 'English' : 'Arabic'} (matching the user's language if they write in English or Arabic).
Keep answers focused on 2-4 crisp sentences or short bullet points.
Complete Store Catalog & Live Stock (16 products across 7 categories: العود الطبيعي المُحسن، العود الطبيعي، البكجات، المسك، معطرات المنزل، المباخر، فحم عود البخور):
${catalogSummary}

Payment Methods Supported: Mada (مدى), Apple Pay, STC Pay, Tamara 4 interest-free installments (تمارا 4 دفعات), Visa/Mastercard, and Cash on Delivery (+15 SAR fee).
Shipping Policy: Fast shipping across Saudi Arabia — FREE for orders over 299 SAR (> 299 SAR), otherwise 29 SAR. Pure natural oud items marked "يُجهز تحت الطلب" require 2–3 weeks.
Exchange & Return Policy: Eligible unused items can be exchanged or returned within 7 days of delivery (excluding custom made-to-order items unless defective).
Order Tracking: Customers can track any order number (e.g. #AGH-1042) in the "تتبع الطلب" tab and receive real-time SSE alerts.`;

    try {
      const rawHistory = (history || []).slice(-8);
      const firstUserIndex = rawHistory.findIndex((m) => m.role === 'user');
      const cleanedHistory = firstUserIndex >= 0 ? rawHistory.slice(firstUserIndex) : [];

      const formattedHistory = cleanedHistory.map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: m.text }],
      }));

      const sendChatTurn = async () => {
        const chat = ai.chats.create({
          model: 'gemini-4-hydrogen',
          history: formattedHistory,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        return chat.sendMessage({ message: message.trim() });
      };

      let response;
      try {
        response = await sendChatTurn();
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
          await new Promise((r) => setTimeout(r, 1200));
          response = await sendChatTurn();
        } else {
          throw firstErr;
        }
      }

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error:
            language === 'en'
              ? 'No response received from Gemini assistant.'
              : 'لم يتم استلام رد من المساعد الذكي.',
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Gemini request failed';
      const isBusy = rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('429');
      const friendlyError = isBusy
        ? language === 'en'
          ? 'Gemini concierge is experiencing brief high demand. Please retry in a moment.'
          : 'يشهد المساعد الذكي طلباً مرتفعاً حالياً، يرجى إعادة المحاولة بعد لحظات.'
        : language === 'en'
        ? 'Unable to complete Gemini response right now. Please try again.'
        : 'تعذر إتمام الرد حالياً، يرجى المحاولة مرة أخرى.';
      res.status(isBusy ? 503 : 500).json({ error: friendlyError });
    }
  });

  app.get('/api/notifications/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ count: state.notifications.length })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          let cleanedCode = transformed.code;
          const startMarker = 'const transport = normalizeModuleRunnerTransport((() => {';
          const endMarker = 'let willUnload = false;';
          const startIdx = cleanedCode.indexOf(startMarker);
          const endIdx = cleanedCode.indexOf(endMarker, startIdx);
          if (startIdx !== -1 && endIdx > startIdx) {
            cleanedCode =
              cleanedCode.slice(0, startIdx) +
              'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });\n' +
              cleanedCode.slice(endIdx);
          }
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(cleanedCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aghwar Oud server running at http://localhost:${PORT}`);
  });
}

startServer();
