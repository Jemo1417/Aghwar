import { STORE_PRODUCTS } from '../../src/data/products';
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
} from '../../src/types/store';
import {
  deriveUidFromEmail,
  extractBearerToken,
  isValidEmailFormat,
  normalizeEmail,
  signCustomerSession,
  STORE_OWNER_EMAIL,
  verifyCustomerSession,
  verifyFirebaseIdTokenRemotely,
} from '../../src/utils/cloudflareAuth';
import {
  calculateCartSummary,
  calculateTamaraInstallments,
  clampBlueprintString,
  filterCustomersBySegment,
  getPaymentMethodLabel,
  validateOfferCampaignInput,
  validateSaudiPhone,
} from '../../src/utils/commerce';
import {
  DEFAULT_STORE_SETTINGS,
  mergeStoreSettings,
  ProductDraftInput,
  validateAndBuildProduct,
} from '../../src/utils/sellerManagement';
import {
  dispatchWhatsAppOrderAlert,
  isWhatsAppCloudConfigured,
  WhatsAppCloudConfig,
} from '../../src/utils/whatsappBusiness';

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface D1ResultLike<T = Record<string, unknown>> {
  results?: T[];
  success?: boolean;
}

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  run(): Promise<D1ResultLike>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch?<T = unknown>(statements: D1PreparedStatementLike[]): Promise<Array<D1ResultLike<T>>>;
}

export interface CloudflareEnv {
  GEMINI_API_KEY?: string;
  STORE_KV?: KVNamespaceLike;
  DB?: D1DatabaseLike;
  SESSION_SECRET?: string;
  ADMIN_ACCESS_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_API_VERSION?: string;
  WHATSAPP_TEMPLATE_NAME?: string;
  WHATSAPP_TEMPLATE_LANG?: string;
  APP_URL?: string;
}

interface RestockSubscriptionRecord {
  id: string;
  userId?: string;
  customerEmail?: string;
  productId: string;
  productName: string;
  variantId: string;
  phone: string;
  createdAt: string;
}

interface PersistedState {
  catalogVersion: number;
  nextOrderSeq: number;
  products: Product[];
  orders: Order[];
  notifications: LiveNotification[];
  restockSubscriptions: RestockSubscriptionRecord[];
  customers: CustomerSubscriber[];
  offers: OfferCampaign[];
  storeSettings?: StoreSettings;
}

const CURRENT_CATALOG_VERSION = 2;
const KV_STATE_KEY = 'aghwar_oud_store_state_v3';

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

function createDefaultState(): PersistedState {
  const seedCreatedAt = new Date(Date.now() - 1000 * 60 * 90).toISOString();
  return {
    catalogVersion: CURRENT_CATALOG_VERSION,
    nextOrderSeq: 1043,
    products: structuredClone(STORE_PRODUCTS),
    orders: [
      {
        orderNumber: 'AGH-1042',
        createdAt: seedCreatedAt,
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
        message:
          'تصفح الآن العود الطبيعي المُحسّن، العود الطبيعي، البكجات، المسك، معطرات المنزل، المباخر، وفحم وادي حلفا.',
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
    customers: [],
    offers: [],
    storeSettings: { ...DEFAULT_STORE_SETTINGS },
  };
}

let memoryState: PersistedState = createDefaultState();

// ==========================================
// Cloudflare D1 Schema & Storage Helpers
// ==========================================

const d1InitializedInstances = new WeakSet<D1DatabaseLike>();

const D1_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS store_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS customers (
    uid TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT 'الرياض',
    address TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT 'ar',
    theme TEXT NOT NULL DEFAULT 'light',
    marketing_opt_in INTEGER NOT NULL DEFAULT 1,
    order_updates INTEGER NOT NULL DEFAULT 1,
    restock_alerts INTEGER NOT NULL DEFAULT 1,
    flash_offers INTEGER NOT NULL DEFAULT 1,
    new_arrivals INTEGER NOT NULL DEFAULT 1,
    auth_provider TEXT NOT NULL DEFAULT 'email',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    order_number TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    customer_email TEXT DEFAULT '',
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_city TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    customer_notes TEXT DEFAULT '',
    payment_method TEXT NOT NULL,
    payment_label TEXT NOT NULL,
    status TEXT NOT NULL,
    subtotal REAL NOT NULL,
    shipping_fee REAL NOT NULL,
    cod_fee REAL NOT NULL,
    vat_included REAL NOT NULL,
    total REAL NOT NULL,
    items_json TEXT NOT NULL,
    installments_json TEXT DEFAULT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    promo_code TEXT NOT NULL DEFAULT '',
    discount_percent INTEGER NOT NULL DEFAULT 0,
    target_segment TEXT NOT NULL DEFAULT 'all_subscribers',
    recipient_count INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_by_uid TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS restock_subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    customer_email TEXT DEFAULT '',
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL DEFAULT '',
    variant_id TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    order_number TEXT DEFAULT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
];

async function ensureD1Schema(db: D1DatabaseLike): Promise<void> {
  if (d1InitializedInstances.has(db)) return;

  for (const sql of D1_DDL_STATEMENTS) {
    await db.prepare(sql).run();
  }

  const existingInit = await db
    .prepare(`SELECT value FROM store_settings WHERE key = ?`)
    .bind('catalog_version')
    .first<{ value: string }>();

  const defaults = createDefaultState();

  if (!existingInit) {
    await db
      .prepare(`INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)`)
      .bind('catalog_version', String(CURRENT_CATALOG_VERSION))
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)`)
      .bind('next_order_seq', String(defaults.nextOrderSeq))
      .run();
    await db
      .prepare(`INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)`)
      .bind('products_json', JSON.stringify(defaults.products))
      .run();

    for (const order of defaults.orders) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO orders (
            order_number, user_id, customer_email, customer_name, customer_phone,
            customer_city, customer_address, customer_notes, payment_method, payment_label,
            status, subtotal, shipping_fee, cod_fee, vat_included, total, items_json,
            installments_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          order.orderNumber,
          order.userId || '',
          order.customerEmail || '',
          order.customer.fullName,
          order.customer.phone,
          order.customer.city,
          order.customer.address,
          order.customer.notes || '',
          order.paymentMethod,
          order.paymentLabel,
          order.status,
          order.subtotal,
          order.shippingFee,
          order.codFee,
          order.vatIncluded,
          order.total,
          JSON.stringify(order.items),
          order.installments ? JSON.stringify(order.installments) : null,
          order.createdAt,
          order.createdAt
        )
        .run();
    }

    for (const notif of defaults.notifications) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO notifications (id, type, title, message, order_number, read, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          notif.id,
          notif.type,
          notif.title,
          notif.message,
          notif.orderNumber || null,
          notif.read ? 1 : 0,
          notif.createdAt
        )
        .run();
    }
  }

  d1InitializedInstances.add(db);
}

function mapD1CustomerRow(row: Record<string, unknown>): CustomerSubscriber {
  return {
    uid: String(row.uid ?? ''),
    email: String(row.email ?? ''),
    displayName: String(row.display_name ?? ''),
    phone: String(row.phone ?? ''),
    city: String(row.city ?? 'الرياض'),
    address: String(row.address ?? ''),
    language: row.language === 'en' ? 'en' : 'ar',
    theme: row.theme === 'dark' ? 'dark' : 'light',
    marketingOptIn: Number(row.marketing_opt_in ?? 1) === 1,
    orderUpdates: Number(row.order_updates ?? 1) === 1,
    restockAlerts: Number(row.restock_alerts ?? 1) === 1,
    flashOffers: Number(row.flash_offers ?? 1) === 1,
    newArrivals: Number(row.new_arrivals ?? 1) === 1,
    authProvider: row.auth_provider === 'google' ? 'google' : 'email',
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapD1OrderRow(row: Record<string, unknown>): Order {
  let items: CartItem[] = [];
  let installments: Order['installments'];
  try {
    items = JSON.parse(String(row.items_json ?? '[]')) as CartItem[];
  } catch {
    items = [];
  }
  try {
    if (row.installments_json) {
      installments = JSON.parse(String(row.installments_json)) as Order['installments'];
    }
  } catch {
    installments = undefined;
  }
  return {
    orderNumber: String(row.order_number ?? ''),
    userId: row.user_id ? String(row.user_id) : undefined,
    customerEmail: row.customer_email ? String(row.customer_email) : undefined,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    status: (String(row.status) as OrderStatus) || OrderStatus.CONFIRMED,
    paymentMethod: (String(row.payment_method) as PaymentMethodId) || PaymentMethodId.MADA,
    paymentLabel: String(row.payment_label ?? 'بطاقة مدى (Mada)'),
    customer: {
      fullName: String(row.customer_name ?? ''),
      phone: String(row.customer_phone ?? ''),
      city: String(row.customer_city ?? 'الرياض'),
      address: String(row.customer_address ?? ''),
      notes: String(row.customer_notes ?? ''),
    },
    items,
    subtotal: Number(row.subtotal ?? 0),
    shippingFee: Number(row.shipping_fee ?? 0),
    codFee: Number(row.cod_fee ?? 0),
    vatIncluded: Number(row.vat_included ?? 0),
    total: Number(row.total ?? 0),
    installments,
  };
}

function mapD1OfferRow(row: Record<string, unknown>): OfferCampaign {
  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? ''),
    message: String(row.message ?? ''),
    promoCode: String(row.promo_code ?? ''),
    discountPercent: Number(row.discount_percent ?? 0),
    targetSegment: (String(row.target_segment ?? 'all_subscribers') as OfferTargetSegment),
    recipientCount: Number(row.recipient_count ?? 0),
    active: Number(row.active ?? 1) === 1,
    createdByUid: String(row.created_by_uid ?? ''),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapD1NotificationRow(row: Record<string, unknown>): LiveNotification {
  return {
    id: String(row.id ?? ''),
    type: (String(row.type ?? NotificationType.COLLECTION) as NotificationType),
    title: String(row.title ?? ''),
    message: String(row.message ?? ''),
    orderNumber: row.order_number ? String(row.order_number) : undefined,
    read: Number(row.read ?? 0) === 1,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

async function getState(env: CloudflareEnv): Promise<PersistedState> {
  if (env.DB) {
    try {
      await ensureD1Schema(env.DB);

      const settingsRows = await env.DB.prepare(`SELECT key, value FROM store_settings`).all<{
        key: string;
        value: string;
      }>();
      const settingsMap = new Map<string, string>();
      for (const row of settingsRows.results || []) {
        settingsMap.set(row.key, row.value);
      }

      const [ordersRes, notifsRes, customersRes, offersRes, restockRes] = await Promise.all([
        env.DB.prepare(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 100`).all(),
        env.DB.prepare(`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 40`).all(),
        env.DB.prepare(`SELECT * FROM customers ORDER BY updated_at DESC LIMIT 500`).all(),
        env.DB.prepare(`SELECT * FROM offers ORDER BY created_at DESC LIMIT 100`).all(),
        env.DB.prepare(`SELECT * FROM restock_subscriptions ORDER BY created_at DESC LIMIT 200`).all(),
      ]);

      let products: Product[] = structuredClone(STORE_PRODUCTS);
      const productsRaw = settingsMap.get('products_json');
      if (productsRaw) {
        try {
          const parsedProducts = JSON.parse(productsRaw) as Product[];
          if (Array.isArray(parsedProducts) && parsedProducts.length > 0) {
            products = parsedProducts;
          }
        } catch {
          products = structuredClone(STORE_PRODUCTS);
        }
      }

      let storeSettings = { ...DEFAULT_STORE_SETTINGS };
      const rawStoreSettings = settingsMap.get('store_settings_json');
      if (rawStoreSettings) {
        try {
          storeSettings = mergeStoreSettings(JSON.parse(rawStoreSettings) as Partial<StoreSettings>);
        } catch {
          storeSettings = { ...DEFAULT_STORE_SETTINGS };
        }
      }

      return {
        catalogVersion: CURRENT_CATALOG_VERSION,
        nextOrderSeq: Number(settingsMap.get('next_order_seq') || 1043),
        products,
        orders: (ordersRes.results || []).map(mapD1OrderRow),
        notifications: (notifsRes.results || []).map(mapD1NotificationRow),
        customers: (customersRes.results || []).map(mapD1CustomerRow),
        offers: (offersRes.results || []).map(mapD1OfferRow),
        storeSettings,
        restockSubscriptions: (restockRes.results || []).map((r) => ({
          id: String(r.id ?? ''),
          userId: r.user_id ? String(r.user_id) : undefined,
          customerEmail: r.customer_email ? String(r.customer_email) : undefined,
          productId: String(r.product_id ?? ''),
          productName: String(r.product_name ?? ''),
          variantId: String(r.variant_id ?? ''),
          phone: String(r.phone ?? ''),
          createdAt: String(r.created_at ?? ''),
        })),
      };
    } catch {
      // Fall through cleanly to KV or memory if D1 fails transiently
    }
  }

  if (env.STORE_KV) {
    try {
      const raw = await env.STORE_KV.get(KV_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (
          parsed.catalogVersion === CURRENT_CATALOG_VERSION &&
          Array.isArray(parsed.products) &&
          parsed.products.length > 0
        ) {
          return {
            catalogVersion: CURRENT_CATALOG_VERSION,
            nextOrderSeq: parsed.nextOrderSeq || 1043,
            products: parsed.products,
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
            notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
            restockSubscriptions: Array.isArray(parsed.restockSubscriptions)
              ? parsed.restockSubscriptions
              : [],
            customers: Array.isArray(parsed.customers) ? parsed.customers : [],
            offers: Array.isArray(parsed.offers) ? parsed.offers : [],
            storeSettings: mergeStoreSettings(parsed.storeSettings),
          };
        }
      }
    } catch {
      // Fallback to in-memory isolate state
    }
  }
  return memoryState;
}

async function persistFullKVOrMemory(env: CloudflareEnv, state: PersistedState): Promise<void> {
  memoryState = state;
  if (env.STORE_KV) {
    try {
      await env.STORE_KV.put(KV_STATE_KEY, JSON.stringify(state));
    } catch {
      // Non-fatal fallback
    }
  }
}

async function upsertCustomerInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  subscriber: CustomerSubscriber
): Promise<void> {
  const idx = state.customers.findIndex(
    (c) => c.uid === subscriber.uid || normalizeEmail(c.email) === normalizeEmail(subscriber.email)
  );
  if (idx >= 0) {
    state.customers[idx] = subscriber;
  } else {
    state.customers = [subscriber, ...state.customers];
  }

  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(
      `INSERT INTO customers (
        uid, email, display_name, phone, city, address, language, theme,
        marketing_opt_in, order_updates, restock_alerts, flash_offers, new_arrivals,
        auth_provider, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        display_name = excluded.display_name,
        phone = excluded.phone,
        city = excluded.city,
        address = excluded.address,
        language = excluded.language,
        theme = excluded.theme,
        marketing_opt_in = excluded.marketing_opt_in,
        order_updates = excluded.order_updates,
        restock_alerts = excluded.restock_alerts,
        flash_offers = excluded.flash_offers,
        new_arrivals = excluded.new_arrivals,
        auth_provider = excluded.auth_provider,
        updated_at = excluded.updated_at`
    )
      .bind(
        subscriber.uid,
        normalizeEmail(subscriber.email),
        subscriber.displayName,
        subscriber.phone,
        subscriber.city,
        subscriber.address,
        subscriber.language,
        subscriber.theme,
        subscriber.marketingOptIn ? 1 : 0,
        subscriber.orderUpdates ? 1 : 0,
        subscriber.restockAlerts ? 1 : 0,
        subscriber.flashOffers ? 1 : 0,
        subscriber.newArrivals ? 1 : 0,
        subscriber.authProvider || 'email',
        subscriber.createdAt,
        subscriber.updatedAt
      )
      .run();
  }
  await persistFullKVOrMemory(env, state);
}

async function persistProductsAndSeq(
  env: CloudflareEnv,
  state: PersistedState
): Promise<void> {
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(`INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`)
      .bind('next_order_seq', String(state.nextOrderSeq))
      .run();
    await env.DB.prepare(`INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`)
      .bind('products_json', JSON.stringify(state.products))
      .run();
    if (state.storeSettings) {
      await env.DB.prepare(`INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`)
        .bind('store_settings_json', JSON.stringify(state.storeSettings))
        .run();
    }
  }
  await persistFullKVOrMemory(env, state);
}

async function insertOrderInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  order: Order
): Promise<void> {
  state.orders = [order, ...state.orders].slice(0, 100);
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(
      `INSERT INTO orders (
        order_number, user_id, customer_email, customer_name, customer_phone,
        customer_city, customer_address, customer_notes, payment_method, payment_label,
        status, subtotal, shipping_fee, cod_fee, vat_included, total, items_json,
        installments_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        order.orderNumber,
        order.userId || '',
        order.customerEmail || '',
        order.customer.fullName,
        order.customer.phone,
        order.customer.city,
        order.customer.address,
        order.customer.notes || '',
        order.paymentMethod,
        order.paymentLabel,
        order.status,
        order.subtotal,
        order.shippingFee,
        order.codFee,
        order.vatIncluded,
        order.total,
        JSON.stringify(order.items),
        order.installments ? JSON.stringify(order.installments) : null,
        order.createdAt,
        order.createdAt
      )
      .run();
  }
  await persistProductsAndSeq(env, state);
}

async function updateOrderStatusInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  order: Order
): Promise<void> {
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE order_number = ?`)
      .bind(order.status, new Date().toISOString(), order.orderNumber)
      .run();
  }
  await persistFullKVOrMemory(env, state);
}

async function insertOfferInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  offer: OfferCampaign
): Promise<void> {
  state.offers = [offer, ...state.offers].slice(0, 100);
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(
      `INSERT INTO offers (
        id, title, message, promo_code, discount_percent, target_segment,
        recipient_count, active, created_by_uid, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        offer.id,
        offer.title,
        offer.message,
        offer.promoCode,
        offer.discountPercent,
        offer.targetSegment,
        offer.recipientCount,
        offer.active ? 1 : 0,
        offer.createdByUid,
        offer.createdAt
      )
      .run();
  }
  await persistFullKVOrMemory(env, state);
}

async function updateOfferActiveInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  offer: OfferCampaign
): Promise<void> {
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(`UPDATE offers SET active = ? WHERE id = ?`)
      .bind(offer.active ? 1 : 0, offer.id)
      .run();
  }
  await persistFullKVOrMemory(env, state);
}

async function insertRestockInBackend(
  env: CloudflareEnv,
  state: PersistedState,
  sub: RestockSubscriptionRecord
): Promise<void> {
  state.restockSubscriptions = [sub, ...state.restockSubscriptions].slice(0, 200);
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(
      `INSERT OR REPLACE INTO restock_subscriptions (
        id, user_id, customer_email, product_id, product_name, variant_id, phone, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        sub.id,
        sub.userId || '',
        sub.customerEmail || '',
        sub.productId,
        sub.productName,
        sub.variantId,
        sub.phone,
        sub.createdAt
      )
      .run();
  }
  await persistFullKVOrMemory(env, state);
}

async function addNotification(
  env: CloudflareEnv,
  state: PersistedState,
  input: Omit<LiveNotification, 'id' | 'createdAt' | 'read'>
): Promise<LiveNotification> {
  const notification: LiveNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    read: false,
    ...input,
  };
  state.notifications = [notification, ...state.notifications].slice(0, 40);
  if (env.DB) {
    await ensureD1Schema(env.DB);
    await env.DB.prepare(
      `INSERT INTO notifications (id, type, title, message, order_number, read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        notification.id,
        notification.type,
        notification.title,
        notification.message,
        notification.orderNumber || null,
        0,
        notification.createdAt
      )
      .run();
  }
  await persistFullKVOrMemory(env, state);
  return notification;
}

function getDatabaseBackendName(env: CloudflareEnv): 'cloudflare-d1' | 'cloudflare-kv' | 'memory' {
  if (env.DB) return 'cloudflare-d1';
  if (env.STORE_KV) return 'cloudflare-kv';
  return 'memory';
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

async function readJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

function buildSessionCookie(token: string, requestUrl: URL, clear = false): string {
  const isHttps = requestUrl.protocol === 'https:';
  const parts = [
    `aghwar_session=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${60 * 60 * 24 * 30}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function subscriberToProfileAndPrefs(sub: CustomerSubscriber): {
  profile: UserProfile;
  preferences: NotificationPreferences;
} {
  return {
    profile: {
      displayName: sub.displayName,
      phone: sub.phone,
      city: sub.city || 'الرياض',
      address: sub.address,
      language: sub.language === 'en' ? 'en' : 'ar',
      theme: sub.theme === 'dark' ? 'dark' : 'light',
      marketingOptIn: sub.marketingOptIn,
    },
    preferences: {
      browserPushEnabled: true,
      orderUpdates: sub.orderUpdates,
      restockAlerts: sub.restockAlerts,
      flashOffers: sub.flashOffers,
      newArrivals: sub.newArrivals,
    },
  };
}

async function handleChat(request: Request, env: CloudflareEnv, state: PersistedState): Promise<Response> {
  const body = await readJsonBody<{
    message?: string;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    language?: 'ar' | 'en';
  }>(request);

  const language = body?.language === 'en' ? 'en' : 'ar';
  const message = body?.message?.trim();

  if (!message) {
    return jsonResponse({ error: 'الرسالة مطلوبة.' }, 400);
  }

  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return jsonResponse(
      {
        error:
          language === 'en'
            ? 'Gemini API key is not configured in Cloudflare Environment Variables.'
            : 'خدمة المساعد الذكي غير مهيأة بمفتاح GEMINI_API_KEY في متغيرات Cloudflare.',
      },
      503
    );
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
Complete Store Catalog & Live Stock (16 products across 7 categories):
${catalogSummary}

Payment Methods Supported: Mada (مدى), Apple Pay, STC Pay, Tamara 4 interest-free installments, Visa/Mastercard, and Cash on Delivery (+15 SAR fee).
Shipping Policy: Fast shipping across Saudi Arabia — FREE for orders over 299 SAR (> 299 SAR), otherwise 29 SAR. Pure natural oud items marked "يُجهز تحت الطلب" require 2–3 weeks.
Exchange & Return Policy: Eligible unused items can be exchanged or returned within 7 days of delivery.`;

  const rawHistory = (body?.history || []).slice(-8);
  const firstUserIdx = rawHistory.findIndex((m) => m.role === 'user');
  const cleanedHistory = firstUserIdx >= 0 ? rawHistory.slice(firstUserIdx) : [];

  const contents = [
    ...cleanedHistory.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
        }),
      }
    );

    if (!geminiRes.ok) {
      const statusCode = geminiRes.status === 429 || geminiRes.status === 503 ? 503 : 502;
      return jsonResponse(
        {
          error:
            language === 'en'
              ? 'Gemini concierge is experiencing brief high demand. Please retry in a moment.'
              : 'يشهد المساعد الذكي طلباً مرتفعاً حالياً، يرجى إعادة المحاولة بعد لحظات.',
        },
        statusCode
      );
    }

    const payload = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const reply = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim();

    if (!reply) {
      return jsonResponse(
        {
          error:
            language === 'en'
              ? 'No response received from Gemini assistant.'
              : 'لم يتم استلام رد من المساعد الذكي.',
        },
        502
      );
    }

    return jsonResponse({ reply });
  } catch {
    return jsonResponse(
      {
        error:
          language === 'en'
            ? 'Unable to complete Gemini response right now. Please try again.'
            : 'تعذر إتمام الرد حالياً، يرجى المحاولة مرة أخرى.',
      },
      500
    );
  }
}

export async function onRequest(context: {
  request: Request;
  env?: CloudflareEnv;
}): Promise<Response> {
  const request = context.request;
  const env = context.env || {};
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const state = await getState(env);
  const databaseBackend = getDatabaseBackendName(env);
  const bearerToken = extractBearerToken(request);
  const session = await verifyCustomerSession(bearerToken, env.SESSION_SECRET);

  if (method === 'GET' && path === '/api/health') {
    return jsonResponse({
      ok: true,
      service: 'aghwar-oud-store',
      runtime: 'cloudflare-pages',
      databaseBackend,
    });
  }

  // ==========================================
  // Customer Authentication & Profile Sync (Cloudflare D1 / KV)
  // ==========================================

  if (method === 'POST' && path === '/api/customers/login') {
    const body = await readJsonBody<{
      idToken?: string;
      email?: string;
      displayName?: string;
      phone?: string;
      adminKey?: string;
      profile?: Partial<UserProfile>;
      preferences?: Partial<NotificationPreferences>;
    }>(request);

    let verifiedEmail = '';
    let resolvedUid = '';
    let provider: 'email' | 'google' = 'email';
    let resolvedName = body?.displayName?.trim() || body?.profile?.displayName?.trim() || '';

    if (body?.idToken) {
      const verified = await verifyFirebaseIdTokenRemotely(
        body.idToken,
        env.FIREBASE_PROJECT_ID || 'smart-runner-z5gvv'
      );
      if (!verified) {
        return jsonResponse({ error: 'تعذر التحقق من رمز الدخول السحابي عبر Google.' }, 401);
      }
      verifiedEmail = verified.email;
      resolvedUid = verified.uid;
      provider = 'google';
      resolvedName = resolvedName || verified.name || verifiedEmail.split('@')[0];
    } else if (body?.email) {
      if (!isValidEmailFormat(body.email)) {
        return jsonResponse({ error: 'يرجى إدخال بريد إلكتروني صحيح.' }, 400);
      }
      verifiedEmail = normalizeEmail(body.email);

      // Protect store owner email unless verified via Google ID Token or configured ADMIN_ACCESS_KEY
      if (verifiedEmail === STORE_OWNER_EMAIL) {
        const expectedKey = env.ADMIN_ACCESS_KEY?.trim();
        if (!expectedKey || body.adminKey !== expectedKey) {
          return jsonResponse(
            {
              error:
                'حساب مالك المتجر يتطلب تسجيل الدخول عبر Google للتحقق من الهوية، أو إدخال مفتاح الإدارة (ADMIN_ACCESS_KEY).',
            },
            403
          );
        }
      }

      resolvedUid = deriveUidFromEmail(verifiedEmail);
      provider = 'email';
      resolvedName = resolvedName || verifiedEmail.split('@')[0];
    } else {
      return jsonResponse({ error: 'يرجى إدخال البريد الإلكتروني أو تسجيل الدخول بحساب Google.' }, 400);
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
          displayName: clampBlueprintString(
            existing.displayName || resolvedName || 'عميل أغوار',
            120
          ),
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
            typeof body?.preferences?.orderUpdates === 'boolean'
              ? body.preferences.orderUpdates
              : true,
          restockAlerts:
            typeof body?.preferences?.restockAlerts === 'boolean'
              ? body.preferences.restockAlerts
              : true,
          flashOffers:
            typeof body?.preferences?.flashOffers === 'boolean' ? body.preferences.flashOffers : true,
          newArrivals:
            typeof body?.preferences?.newArrivals === 'boolean' ? body.preferences.newArrivals : true,
          authProvider: provider,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

    await upsertCustomerInBackend(env, state, subscriber);

    const sessionToken = await signCustomerSession(
      { uid: subscriber.uid, email: subscriber.email, isAdmin, provider },
      env.SESSION_SECRET
    );

    const { profile, preferences } = subscriberToProfileAndPrefs(subscriber);

    return jsonResponse(
      {
        sessionToken,
        databaseBackend,
        user: {
          uid: subscriber.uid,
          email: subscriber.email,
          displayName: subscriber.displayName,
          provider,
          isAdmin,
        },
        profile,
        preferences,
        subscriber,
      },
      200,
      { 'Set-Cookie': buildSessionCookie(sessionToken, url) }
    );
  }

  if (method === 'GET' && path === '/api/customers/me') {
    if (!session) {
      return jsonResponse({ authenticated: false, user: null, databaseBackend });
    }
    const existing = state.customers.find(
      (c) => c.uid === session.uid || normalizeEmail(c.email) === normalizeEmail(session.email)
    );
    if (!existing) {
      return jsonResponse({ authenticated: false, user: null, databaseBackend });
    }
    const { profile, preferences } = subscriberToProfileAndPrefs(existing);
    return jsonResponse({
      authenticated: true,
      databaseBackend,
      user: {
        uid: existing.uid,
        email: existing.email,
        displayName: existing.displayName,
        provider: existing.authProvider || session.provider,
        isAdmin: normalizeEmail(existing.email) === STORE_OWNER_EMAIL && session.isAdmin,
      },
      profile,
      preferences,
      subscriber: existing,
    });
  }

  if (method === 'POST' && path === '/api/customers/logout') {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': buildSessionCookie('', url, true) }
    );
  }

  if (method === 'PUT' && path === '/api/customers/profile') {
    if (!session) {
      return jsonResponse({ error: 'يرجى تسجيل الدخول أولاً لحفظ البيانات.' }, 401);
    }

    const body = await readJsonBody<{
      profile?: Partial<UserProfile>;
      preferences?: Partial<NotificationPreferences>;
    }>(request);

    const existing = state.customers.find(
      (c) => c.uid === session.uid || normalizeEmail(c.email) === normalizeEmail(session.email)
    );
    const nowIso = new Date().toISOString();

    const updated: CustomerSubscriber = {
      uid: existing?.uid || session.uid,
      email: existing?.email || session.email,
      displayName: clampBlueprintString(
        body?.profile?.displayName ?? existing?.displayName ?? 'عميل أغوار',
        120
      ),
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

    await upsertCustomerInBackend(env, state, updated);
    const { profile, preferences } = subscriberToProfileAndPrefs(updated);

    return jsonResponse({
      ok: true,
      databaseBackend,
      subscriber: updated,
      profile,
      preferences,
    });
  }

  if (method === 'GET' && path === '/api/customers') {
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      return jsonResponse({ error: 'الوصول لقاعدة بيانات العملاء مقصور على مالك المتجر.' }, 403);
    }
    return jsonResponse({ customers: state.customers, databaseBackend });
  }

  // ==========================================
  // Promotional Offer Campaigns (Cloudflare D1 / KV)
  // ==========================================

  if (method === 'GET' && path === '/api/offers') {
    const isAdmin = Boolean(
      session && session.isAdmin && normalizeEmail(session.email) === STORE_OWNER_EMAIL
    );
    if (isAdmin) {
      return jsonResponse({ offers: state.offers, databaseBackend });
    }
    if (!session) {
      return jsonResponse({ offers: [], databaseBackend });
    }
    const activeOffers = state.offers.filter((o) => o.active);
    return jsonResponse({ offers: activeOffers, databaseBackend });
  }

  if (method === 'POST' && path === '/api/offers') {
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      return jsonResponse({ error: 'إرسال العروض الترويجية مقصور على مالك المتجر.' }, 403);
    }

    const body = await readJsonBody<{
      title?: string;
      message?: string;
      promoCode?: string;
      discountPercent?: number;
      targetSegment?: OfferTargetSegment;
    }>(request);

    const validation = validateOfferCampaignInput({
      title: body?.title || '',
      message: body?.message || '',
      promoCode: body?.promoCode || '',
      discountPercent: Number(body?.discountPercent ?? 0),
    });
    if (!validation.valid) {
      return jsonResponse({ error: validation.error || 'بيانات العرض غير صالحة.' }, 400);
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

    await insertOfferInBackend(env, state, offer);
    const notification = await addNotification(env, state, {
      type: NotificationType.OFFER,
      title: offer.title,
      message: offer.promoCode ? `${offer.message} — كود الخصم: ${offer.promoCode}` : offer.message,
    });

    return jsonResponse({ offer, notification, databaseBackend }, 201);
  }

  if (method === 'PATCH' && /^\/api\/offers\/[^/]+$/.test(path)) {
    if (!session || !session.isAdmin || normalizeEmail(session.email) !== STORE_OWNER_EMAIL) {
      return jsonResponse({ error: 'تعديل العروض مقصور على مالك المتجر.' }, 403);
    }
    const offerId = decodeURIComponent(path.slice('/api/offers/'.length));
    const target = state.offers.find((o) => o.id === offerId);
    if (!target) {
      return jsonResponse({ error: 'العرض غير موجود.' }, 404);
    }
    const body = await readJsonBody<{ active?: boolean }>(request);
    target.active = typeof body?.active === 'boolean' ? body.active : !target.active;
    await updateOfferActiveInBackend(env, state, target);
    return jsonResponse({ offer: target, databaseBackend });
  }

  // ==========================================
  // Products, Orders, Seller Inventory, Alerts
  // ==========================================

  if (method === 'GET' && path === '/api/products') {
    return jsonResponse({ products: state.products });
  }

  if (method === 'GET' && path === '/api/orders') {
    if (session?.isAdmin && normalizeEmail(session.email) === STORE_OWNER_EMAIL) {
      return jsonResponse({ orders: state.orders, databaseBackend });
    }
    if (session) {
      const myOrders = state.orders.filter(
        (o) =>
          o.userId === session.uid ||
          (o.customerEmail && normalizeEmail(o.customerEmail) === normalizeEmail(session.email)) ||
          o.orderNumber === 'AGH-1042'
      );
      return jsonResponse({ orders: myOrders, databaseBackend });
    }
    return jsonResponse({ orders: state.orders, databaseBackend });
  }

  if (method === 'GET' && path.startsWith('/api/orders/')) {
    const orderNumRaw = decodeURIComponent(path.slice('/api/orders/'.length));
    const cleanNum = orderNumRaw.replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      return jsonResponse({ error: 'لم يتم العثور على طلب بهذا الرقم.' }, 404);
    }
    return jsonResponse({ order });
  }

  const getEdgeWhatsAppConfig = (storeName?: string): WhatsAppCloudConfig => ({
    accessToken: env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
    apiVersion: env.WHATSAPP_API_VERSION || 'v21.0',
    templateName: env.WHATSAPP_TEMPLATE_NAME,
    templateLang: env.WHATSAPP_TEMPLATE_LANG || 'ar',
    storeName: storeName || mergeStoreSettings(state.storeSettings).storeNameAr,
    appUrl: env.APP_URL,
  });

  if (method === 'GET' && path === '/api/whatsapp/status') {
    const cfg = getEdgeWhatsAppConfig();
    return jsonResponse({
      configured: isWhatsAppCloudConfigured(cfg),
      apiVersion: cfg.apiVersion || 'v21.0',
      templateConfigured: Boolean(cfg.templateName?.trim()),
    });
  }

  if (method === 'POST' && path === '/api/orders') {
    const body = await readJsonBody<{
      items?: CartItem[];
      customer?: CustomerInfo;
      paymentMethod?: PaymentMethodId;
      whatsappOptIn?: boolean;
    }>(request);

    if (!body?.items || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonResponse({ error: 'السلة فارغة. يرجى إضافة منتجات قبل إتمام الطلب.' }, 400);
    }

    const customer = body.customer;
    if (
      !customer ||
      !customer.fullName?.trim() ||
      !customer.city?.trim() ||
      !customer.address?.trim() ||
      !validateSaudiPhone(customer.phone || '')
    ) {
      return jsonResponse({ error: 'يرجى التحقق من اكتمال بيانات العميل ورقم الجوال السعودي.' }, 400);
    }

    const paymentMethod = body.paymentMethod || PaymentMethodId.MADA;
    const whatsappOptIn = body.whatsappOptIn !== false;
    const verifiedItems: CartItem[] = [];

    for (const item of body.items) {
      const product = state.products.find((p) => p.id === item.productId);
      const variant = product?.variants.find((v) => v.id === item.variantId);
      if (!product || !variant) {
        return jsonResponse({ error: 'أحد المنتجات في السلة غير متوفر حالياً.' }, 400);
      }
      const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      if (variant.stock < qty) {
        return jsonResponse(
          {
            error: `الكمية المطلوبة من ${product.name} (${variant.label}) تتجاوز المخزون المتاح (${variant.stock}).`,
          },
          400
        );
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
          getEdgeWhatsAppConfig(activeSettings.storeNameAr)
        )
      : undefined;

    if (whatsappAlert) {
      order.whatsappLogs = [whatsappAlert];
    }

    await insertOrderInBackend(env, state, order);
    await addNotification(env, state, {
      type: NotificationType.ORDER,
      title: `تم تأكيد الطلب #${orderNumber}`,
      message: `شكراً ${order.customer.fullName}، تم استلام طلبك بقيمة ${order.total} ر.س عبر ${order.paymentLabel}.`,
      orderNumber,
    });

    return jsonResponse({ order, products: state.products, whatsappAlert, databaseBackend }, 201);
  }

  if (method === 'PATCH' && /^\/api\/orders\/[^/]+\/status$/.test(path)) {
    const segment = path.replace(/^\/api\/orders\//, '').replace(/\/status$/, '');
    const cleanNum = decodeURIComponent(segment).replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      return jsonResponse({ error: 'الطلب غير موجود.' }, 404);
    }

    const body = await readJsonBody<{ status?: OrderStatus }>(request);
    if (body?.status && STATUS_SEQUENCE.includes(body.status)) {
      order.status = body.status;
    } else {
      const currentIdx = STATUS_SEQUENCE.indexOf(order.status);
      const nextIdx = Math.min(STATUS_SEQUENCE.length - 1, currentIdx + 1);
      order.status = STATUS_SEQUENCE[nextIdx];
    }

    const whatsappAlert =
      order.whatsappOptIn !== false
        ? await dispatchWhatsAppOrderAlert(order, 'status_update', getEdgeWhatsAppConfig())
        : undefined;

    if (whatsappAlert) {
      order.whatsappLogs = [whatsappAlert, ...(order.whatsappLogs || [])].slice(0, 10);
    }

    await updateOrderStatusInBackend(env, state, order);
    const notification = await addNotification(env, state, {
      type: NotificationType.ORDER,
      title: `تحديث الطلب #${order.orderNumber}`,
      message: STATUS_ARABIC_LABEL[order.status],
      orderNumber: order.orderNumber,
    });

    return jsonResponse({ order, notification, whatsappAlert });
  }

  if (method === 'POST' && /^\/api\/orders\/[^/]+\/whatsapp-notify$/.test(path)) {
    const segment = path.replace(/^\/api\/orders\//, '').replace(/\/whatsapp-notify$/, '');
    const cleanNum = decodeURIComponent(segment).replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      return jsonResponse({ error: 'الطلب غير موجود.' }, 404);
    }

    const body = await readJsonBody<{ event?: 'order_confirmed' | 'status_update' }>(request);
    const event =
      body?.event === 'order_confirmed' || body?.event === 'status_update'
        ? body.event
        : order.status === OrderStatus.CONFIRMED
        ? 'order_confirmed'
        : 'status_update';

    const whatsappAlert = await dispatchWhatsAppOrderAlert(order, event, getEdgeWhatsAppConfig());
    order.whatsappLogs = [whatsappAlert, ...(order.whatsappLogs || [])].slice(0, 10);
    await updateOrderStatusInBackend(env, state, order);

    return jsonResponse({ order, whatsappAlert });
  }

  if (method === 'POST' && path === '/api/seller/auth') {
    const body = await readJsonBody<{ passcode?: string }>(request);
    const expectedKey = env.ADMIN_ACCESS_KEY?.trim() || 'aghwar2026';
    const storePasscode = state.storeSettings?.sellerPasscodeHash || expectedKey;

    if (!body?.passcode || (body.passcode.trim() !== expectedKey && body.passcode.trim() !== storePasscode)) {
      return jsonResponse({ error: 'كلمة دخول البائع غير صحيحة.' }, 401);
    }
    return jsonResponse({ success: true, token: 'aghwar-seller-auth-token-ok' });
  }

  if (method === 'PATCH' && /^\/api\/orders\/[^/]+\/payment$/.test(path)) {
    const segment = path.replace(/^\/api\/orders\//, '').replace(/\/payment$/, '');
    const cleanNum = decodeURIComponent(segment).replace(/^#/, '').toUpperCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      return jsonResponse({ error: 'الطلب غير موجود.' }, 404);
    }

    const body = await readJsonBody<{
      paymentStatus?: 'paid' | 'pending_transfer' | 'cod_pending' | 'refunded' | 'failed';
      paymentReference?: string;
    }>(request);

    if (body?.paymentStatus) {
      order.paymentStatus = body.paymentStatus;
    }
    if (typeof body?.paymentReference === 'string') {
      order.paymentReference = body.paymentReference.trim();
    }
    order.paymentUpdatedAt = new Date().toISOString();
    await persistProductsAndSeq(env, state);

    return jsonResponse({ order });
  }

  if (method === 'PATCH' && path === '/api/seller/inventory') {
    const body = await readJsonBody<{
      productId?: string;
      variantId?: string;
      stock?: number;
      notifyRestock?: boolean;
    }>(request);

    const product = state.products.find((p) => p.id === body?.productId);
    const variant = product?.variants.find((v) => v.id === body?.variantId);
    if (!product || !variant || typeof body?.stock !== 'number' || Number.isNaN(body.stock)) {
      return jsonResponse({ error: 'بيانات تحديث المخزون غير صالحة.' }, 400);
    }

    const previousStock = variant.stock;
    variant.stock = Math.max(0, Math.floor(body.stock));

    await persistProductsAndSeq(env, state);
    if ((previousStock === 0 && variant.stock > 0) || body.notifyRestock) {
      await addNotification(env, state, {
        type: NotificationType.RESTOCK,
        title: `تحديث المخزون: ${product.name}`,
        message: `توفر الآن ${variant.stock} عبوة من (${variant.label}) في المتجر.`,
      });
    }

    return jsonResponse({ product, products: state.products });
  }

  if (method === 'GET' && path === '/api/store/settings') {
    return jsonResponse({
      settings: mergeStoreSettings(state.storeSettings),
      databaseBackend,
    });
  }

  if (method === 'PUT' && path === '/api/seller/settings') {
    const incoming = await readJsonBody<Partial<StoreSettings>>(request);
    state.storeSettings = mergeStoreSettings({
      ...mergeStoreSettings(state.storeSettings),
      ...(incoming || {}),
    });
    await persistProductsAndSeq(env, state);
    return jsonResponse({ settings: state.storeSettings, databaseBackend });
  }

  if (method === 'POST' && path === '/api/seller/products') {
    const body = await readJsonBody<ProductDraftInput>(request);
    if (!body) {
      return jsonResponse({ error: 'بيانات المنتج غير صالحة.' }, 400);
    }
    const result = validateAndBuildProduct(body);
    if (!result.valid) {
      return jsonResponse({ error: result.error }, 400);
    }
    state.products = [result.product, ...state.products];
    await persistProductsAndSeq(env, state);
    await addNotification(env, state, {
      type: NotificationType.COLLECTION,
      title: `إضافة منتج جديد: ${result.product.name}`,
      message: `توفر الآن في متجر أغوار العود بسعر يبدأ من ${result.product.variants[0]?.price ?? 0} ر.س.`,
    });
    return jsonResponse({ product: result.product, products: state.products }, 201);
  }

  if (method === 'PUT' && /^\/api\/seller\/products\/[^/]+$/.test(path)) {
    const productId = decodeURIComponent(path.slice('/api/seller/products/'.length));
    const existing = state.products.find((p) => p.id === productId);
    if (!existing) {
      return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
    }
    const body = await readJsonBody<ProductDraftInput>(request);
    if (!body) {
      return jsonResponse({ error: 'بيانات التعديل غير صالحة.' }, 400);
    }
    const result = validateAndBuildProduct(body, existing);
    if (!result.valid) {
      return jsonResponse({ error: result.error }, 400);
    }
    state.products = state.products.map((p) => (p.id === productId ? result.product : p));
    await persistProductsAndSeq(env, state);
    return jsonResponse({ product: result.product, products: state.products });
  }

  if (method === 'DELETE' && /^\/api\/seller\/products\/[^/]+$/.test(path)) {
    const productId = decodeURIComponent(path.slice('/api/seller/products/'.length));
    const exists = state.products.some((p) => p.id === productId);
    if (!exists) {
      return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
    }
    state.products = state.products.filter((p) => p.id !== productId);
    await persistProductsAndSeq(env, state);
    return jsonResponse({ products: state.products });
  }

  if (method === 'POST' && /^\/api\/products\/[^/]+\/reviews$/.test(path)) {
    const productId = decodeURIComponent(
      path.replace(/^\/api\/products\//, '').replace(/\/reviews$/, '')
    );
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
    }
    const body = await readJsonBody<{
      rating?: number;
      comment?: string;
      userEmail?: string;
      userName?: string;
      verifiedPurchase?: boolean;
    }>(request);
    const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating) || 5)));
    const comment = clampBlueprintString(body?.comment || '', 600);
    if (!comment) {
      return jsonResponse({ error: 'يرجى كتابة تعليق التقييم.' }, 400);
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
    await persistProductsAndSeq(env, state);
    return jsonResponse({ product, products: state.products, review }, 201);
  }

  if (method === 'DELETE' && /^\/api\/seller\/reviews\/[^/]+\/[^/]+$/.test(path)) {
    const parts = path.replace(/^\/api\/seller\/reviews\//, '').split('/');
    const productId = decodeURIComponent(parts[0] || '');
    const reviewId = decodeURIComponent(parts[1] || '');
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
    }
    const nextReviews = (product.reviews || []).filter((r) => r.id !== reviewId);
    product.reviews = nextReviews;
    product.reviewCount = nextReviews.length;
    product.rating =
      nextReviews.length > 0
        ? Number((nextReviews.reduce((sum, r) => sum + r.rating, 0) / nextReviews.length).toFixed(1))
        : 5;
    await persistProductsAndSeq(env, state);
    return jsonResponse({ product, products: state.products });
  }

  if (method === 'GET' && path === '/api/notifications') {
    return jsonResponse({ notifications: state.notifications });
  }

  if (method === 'POST' && path === '/api/notifications/read-all') {
    state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    if (env.DB) {
      await ensureD1Schema(env.DB);
      await env.DB.prepare(`UPDATE notifications SET read = 1`).run();
    }
    await persistFullKVOrMemory(env, state);
    return jsonResponse({ notifications: state.notifications });
  }

  if (method === 'POST' && path === '/api/notifications/trigger') {
    const body = await readJsonBody<{
      type?: NotificationType;
      title?: string;
      message?: string;
    }>(request);

    const notification = await addNotification(env, state, {
      type: body?.type || NotificationType.RESTOCK,
      title: body?.title || 'تنبيه توفر فوري — مبخرة الشعر الذكية',
      message:
        body?.message || 'توفرت الآن دفعة جديدة من مبخرة الشعر الذكية المحمولة مع منفذ شحن في المتجر.',
    });

    return jsonResponse({ notification }, 201);
  }

  if (method === 'POST' && path === '/api/restock-alerts') {
    const body = await readJsonBody<{
      productId?: string;
      variantId?: string;
      phone?: string;
    }>(request);

    const product = state.products.find((p) => p.id === body?.productId);
    if (!product) {
      return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
    }

    const variantId = body?.variantId || product.variants[0].id;
    const subRecord: RestockSubscriptionRecord = {
      id: `${session?.uid || 'guest'}-${product.id}-${variantId}-${Date.now()}`,
      userId: session?.uid,
      customerEmail: session?.email,
      productId: product.id,
      productName: product.name,
      variantId,
      phone: body?.phone || 'web-subscriber',
      createdAt: new Date().toISOString(),
    };

    await insertRestockInBackend(env, state, subRecord);
    const notification = await addNotification(env, state, {
      type: NotificationType.RESTOCK,
      title: `تم تفعيل التنبيه اللحظي: ${product.name}`,
      message: 'سيصلك إشعار فوري فور توفر كميات جديدة أو نزول عروض خاصة على هذا الصنف.',
    });

    return jsonResponse({ ok: true, notification, databaseBackend }, 201);
  }

  if (method === 'GET' && path === '/api/notifications/stream') {
    const body = `event: connected\ndata: ${JSON.stringify({ count: state.notifications.length })}\n\n`;
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  }

  if (method === 'POST' && path === '/api/chat') {
    return handleChat(request, env, state);
  }

  return jsonResponse({ error: 'المسار غير موجود.' }, 404);
}
