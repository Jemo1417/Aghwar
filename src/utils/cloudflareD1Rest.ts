import { STORE_PRODUCTS } from '../data/products.ts';
import {
  CustomerSubscriber,
  LiveNotification,
  NotificationType,
  OfferCampaign,
  Order,
  OrderStatus,
  PaymentMethodId,
  Product,
  StoreSettings,
} from '../types/store.ts';

export interface RestockRecord {
  id?: string;
  userId?: string;
  customerEmail?: string;
  productId: string;
  productName?: string;
  variantId: string;
  phone: string;
  createdAt: string;
}

export interface StoreSnapshotState {
  catalogVersion?: number;
  nextOrderSeq: number;
  products: Product[];
  orders: Order[];
  notifications: LiveNotification[];
  restockSubscriptions: RestockRecord[];
  customers: CustomerSubscriber[];
  offers: OfferCampaign[];
  storeSettings?: StoreSettings;
}

export type ActiveCloudflareBackend = 'cloudflare-d1' | 'cloudflare-kv' | 'local-file';

export const CLOUDFLARE_KV_STATE_KEY = 'aghwar_oud_store_state_v3';

export const CLOUDFLARE_D1_DDL = [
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

function getCloudflareCredentials() {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const d1DatabaseId = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  const kvNamespaceId = (process.env.CLOUDFLARE_KV_NAMESPACE_ID || '').trim();
  return { accountId, apiToken, d1DatabaseId, kvNamespaceId };
}

export function isCloudflareD1Configured(): boolean {
  const { accountId, apiToken, d1DatabaseId } = getCloudflareCredentials();
  return Boolean(accountId && apiToken && d1DatabaseId);
}

export function isCloudflareKvConfigured(): boolean {
  const { accountId, apiToken, kvNamespaceId } = getCloudflareCredentials();
  return Boolean(accountId && apiToken && kvNamespaceId);
}

export function getActiveCloudflareBackend(): ActiveCloudflareBackend {
  if (isCloudflareD1Configured()) return 'cloudflare-d1';
  if (isCloudflareKvConfigured()) return 'cloudflare-kv';
  return 'local-file';
}

interface CloudflareD1QueryEnvelope<T = Record<string, unknown>> {
  success?: boolean;
  result?: Array<{
    success?: boolean;
    results?: T[];
  }>;
  errors?: Array<{ message?: string }>;
}

let d1SchemaReady = false;

export async function executeCloudflareD1Query<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = []
): Promise<T[]> {
  const { accountId, apiToken, d1DatabaseId } = getCloudflareCredentials();
  if (!accountId || !apiToken || !d1DatabaseId) {
    return [];
  }

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
      accountId
    )}/d1/database/${encodeURIComponent(d1DatabaseId)}/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
    }
  );

  if (!res.ok) {
    throw new Error(`Cloudflare D1 HTTP ${res.status}`);
  }

  const payload = (await res.json()) as CloudflareD1QueryEnvelope<T>;
  if (!payload.success) {
    const msg = payload.errors?.[0]?.message || 'Cloudflare D1 query error';
    throw new Error(msg);
  }

  return payload.result?.[0]?.results || [];
}

async function ensureCloudflareD1Schema(): Promise<void> {
  if (d1SchemaReady || !isCloudflareD1Configured()) return;
  for (const ddl of CLOUDFLARE_D1_DDL) {
    await executeCloudflareD1Query(ddl);
  }
  d1SchemaReady = true;
}

export async function putCloudflareKvSnapshot(state: StoreSnapshotState): Promise<void> {
  const { accountId, apiToken, kvNamespaceId } = getCloudflareCredentials();
  if (!accountId || !apiToken || !kvNamespaceId) return;

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
      accountId
    )}/storage/kv/namespaces/${encodeURIComponent(kvNamespaceId)}/values/${encodeURIComponent(
      CLOUDFLARE_KV_STATE_KEY
    )}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(state),
    }
  );

  if (!res.ok) {
    throw new Error(`Cloudflare KV write failed (${res.status})`);
  }
}

export async function loadStateFromCloudflare(): Promise<Partial<StoreSnapshotState> | null> {
  if (isCloudflareD1Configured()) {
    try {
      await ensureCloudflareD1Schema();
      const [settingsRows, customerRows, orderRows, offerRows, restockRows, notifRows] =
        await Promise.all([
          executeCloudflareD1Query<{ key: string; value: string }>(
            `SELECT key, value FROM store_settings`
          ),
          executeCloudflareD1Query(`SELECT * FROM customers ORDER BY updated_at DESC LIMIT 500`),
          executeCloudflareD1Query(`SELECT * FROM orders ORDER BY created_at DESC LIMIT 100`),
          executeCloudflareD1Query(`SELECT * FROM offers ORDER BY created_at DESC LIMIT 100`),
          executeCloudflareD1Query(
            `SELECT * FROM restock_subscriptions ORDER BY created_at DESC LIMIT 200`
          ),
          executeCloudflareD1Query(`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 40`),
        ]);

      const hasAnyRemoteRows =
        settingsRows.length > 0 ||
        customerRows.length > 0 ||
        orderRows.length > 0 ||
        offerRows.length > 0;
      if (!hasAnyRemoteRows) {
        return null;
      }

      const settingsMap = new Map<string, string>();
      for (const row of settingsRows) {
        settingsMap.set(String(row.key), String(row.value));
      }

      let products = structuredClone(STORE_PRODUCTS);
      const rawProducts = settingsMap.get('products_json');
      if (rawProducts) {
        try {
          const parsed = JSON.parse(rawProducts) as Product[];
          if (Array.isArray(parsed) && parsed.length > 0) products = parsed;
        } catch {
          products = structuredClone(STORE_PRODUCTS);
        }
      }

      const customers: CustomerSubscriber[] = customerRows.map((r) => ({
        uid: String(r.uid ?? ''),
        email: String(r.email ?? ''),
        displayName: String(r.display_name ?? ''),
        phone: String(r.phone ?? ''),
        city: String(r.city ?? 'الرياض'),
        address: String(r.address ?? ''),
        language: r.language === 'en' ? 'en' : 'ar',
        theme: r.theme === 'dark' ? 'dark' : 'light',
        marketingOptIn: Number(r.marketing_opt_in ?? 1) === 1,
        orderUpdates: Number(r.order_updates ?? 1) === 1,
        restockAlerts: Number(r.restock_alerts ?? 1) === 1,
        flashOffers: Number(r.flash_offers ?? 1) === 1,
        newArrivals: Number(r.new_arrivals ?? 1) === 1,
        authProvider: r.auth_provider === 'google' ? 'google' : 'email',
        createdAt: String(r.created_at ?? new Date().toISOString()),
        updatedAt: String(r.updated_at ?? new Date().toISOString()),
      }));

      const orders: Order[] = orderRows.map((r) => {
        let items: Order['items'] = [];
        try {
          items = JSON.parse(String(r.items_json ?? '[]')) as Order['items'];
        } catch {
          items = [];
        }
        let installments: Order['installments'];
        if (r.installments_json) {
          try {
            installments = JSON.parse(String(r.installments_json)) as Order['installments'];
          } catch {
            installments = undefined;
          }
        }
        return {
          orderNumber: String(r.order_number ?? ''),
          userId: r.user_id ? String(r.user_id) : undefined,
          customerEmail: r.customer_email ? String(r.customer_email) : undefined,
          createdAt: String(r.created_at ?? new Date().toISOString()),
          status: (String(r.status ?? OrderStatus.CONFIRMED) as OrderStatus) || OrderStatus.CONFIRMED,
          paymentMethod:
            (String(r.payment_method ?? PaymentMethodId.MADA) as PaymentMethodId) ||
            PaymentMethodId.MADA,
          paymentLabel: String(r.payment_label ?? 'بطاقة مدى (Mada)'),
          customer: {
            fullName: String(r.customer_name ?? ''),
            phone: String(r.customer_phone ?? ''),
            city: String(r.customer_city ?? ''),
            address: String(r.customer_address ?? ''),
            notes: r.customer_notes ? String(r.customer_notes) : '',
          },
          items,
          subtotal: Number(r.subtotal ?? 0),
          shippingFee: Number(r.shipping_fee ?? 0),
          codFee: Number(r.cod_fee ?? 0),
          vatIncluded: Number(r.vat_included ?? 0),
          total: Number(r.total ?? 0),
          installments,
        };
      });

      const offers: OfferCampaign[] = offerRows.map((r) => ({
        id: String(r.id ?? ''),
        title: String(r.title ?? ''),
        message: String(r.message ?? ''),
        promoCode: String(r.promo_code ?? ''),
        discountPercent: Number(r.discount_percent ?? 0),
        targetSegment:
          r.target_segment === 'flash_offers' || r.target_segment === 'restock_alerts'
            ? r.target_segment
            : 'all_subscribers',
        recipientCount: Number(r.recipient_count ?? 0),
        active: Number(r.active ?? 1) === 1,
        createdByUid: String(r.created_by_uid ?? ''),
        createdAt: String(r.created_at ?? new Date().toISOString()),
      }));

      const notifications: LiveNotification[] = notifRows.map((r) => ({
        id: String(r.id ?? ''),
        type: (String(r.type ?? NotificationType.ORDER) as NotificationType) || NotificationType.ORDER,
        title: String(r.title ?? ''),
        message: String(r.message ?? ''),
        orderNumber: r.order_number ? String(r.order_number) : undefined,
        read: Number(r.read ?? 0) === 1,
        createdAt: String(r.created_at ?? new Date().toISOString()),
      }));

      const restockSubscriptions: RestockRecord[] = restockRows.map((r) => ({
        id: String(r.id ?? ''),
        userId: r.user_id ? String(r.user_id) : undefined,
        customerEmail: r.customer_email ? String(r.customer_email) : undefined,
        productId: String(r.product_id ?? ''),
        productName: String(r.product_name ?? ''),
        variantId: String(r.variant_id ?? ''),
        phone: String(r.phone ?? ''),
        createdAt: String(r.created_at ?? ''),
      }));

      let storeSettings: StoreSettings | undefined;
      const rawStoreSettings = settingsMap.get('store_settings_json');
      if (rawStoreSettings) {
        try {
          storeSettings = JSON.parse(rawStoreSettings) as StoreSettings;
        } catch {
          storeSettings = undefined;
        }
      }

      return {
        nextOrderSeq: Number(settingsMap.get('next_order_seq') || 1043),
        products,
        customers,
        orders,
        offers,
        notifications,
        restockSubscriptions,
        storeSettings,
      };
    } catch {
      // Fall through to KV if configured
    }
  }

  if (isCloudflareKvConfigured()) {
    const { accountId, apiToken, kvNamespaceId } = getCloudflareCredentials();
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
        accountId
      )}/storage/kv/namespaces/${encodeURIComponent(kvNamespaceId)}/values/${encodeURIComponent(
        CLOUDFLARE_KV_STATE_KEY
      )}`,
      {
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
      }
    );
    if (res.ok) {
      return (await res.json()) as Partial<StoreSnapshotState>;
    }
  }

  return null;
}

export async function syncCustomerToCloudflare(
  sub: CustomerSubscriber,
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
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
        updated_at = excluded.updated_at`,
      [
        sub.uid,
        sub.email.trim().toLowerCase(),
        sub.displayName,
        sub.phone,
        sub.city,
        sub.address,
        sub.language,
        sub.theme,
        sub.marketingOptIn ? 1 : 0,
        sub.orderUpdates ? 1 : 0,
        sub.restockAlerts ? 1 : 0,
        sub.flashOffers ? 1 : 0,
        sub.newArrivals ? 1 : 0,
        sub.authProvider || 'email',
        sub.createdAt,
        sub.updatedAt,
      ]
    );
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncSettingsToCloudflare(
  nextOrderSeq: number,
  products: Product[],
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`,
      ['next_order_seq', String(nextOrderSeq)]
    );
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`,
      ['products_json', JSON.stringify(products)]
    );
    if (snapshot?.storeSettings) {
      await executeCloudflareD1Query(
        `INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)`,
        ['store_settings_json', JSON.stringify(snapshot.storeSettings)]
      );
    }
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncOrderToCloudflare(
  order: Order,
  nextOrderSeq: number,
  products: Product[],
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO orders (
        order_number, user_id, customer_email, customer_name, customer_phone,
        customer_city, customer_address, customer_notes, payment_method, payment_label,
        status, subtotal, shipping_fee, cod_fee, vat_included, total, items_json,
        installments_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
        order.createdAt,
      ]
    );
    await syncSettingsToCloudflare(nextOrderSeq, products);
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncOrderStatusToCloudflare(
  orderNumber: string,
  status: string,
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `UPDATE orders SET status = ?, updated_at = ? WHERE order_number = ?`,
      [status, new Date().toISOString(), orderNumber]
    );
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncOfferToCloudflare(
  offer: OfferCampaign,
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO offers (
        id, title, message, promo_code, discount_percent, target_segment,
        recipient_count, active, created_by_uid, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        offer.id,
        offer.title,
        offer.message,
        offer.promoCode,
        offer.discountPercent,
        offer.targetSegment,
        offer.recipientCount,
        offer.active ? 1 : 0,
        offer.createdByUid,
        offer.createdAt,
      ]
    );
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncRestockToCloudflare(
  sub: RestockRecord,
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO restock_subscriptions (
        id, user_id, customer_email, product_id, product_name, variant_id, phone, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sub.id || `${Date.now()}`,
        sub.userId || '',
        sub.customerEmail || '',
        sub.productId,
        sub.productName || '',
        sub.variantId,
        sub.phone,
        sub.createdAt,
      ]
    );
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function syncNotificationToCloudflare(
  notif: LiveNotification,
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(
      `INSERT OR REPLACE INTO notifications (id, type, title, message, order_number, read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        notif.id,
        notif.type,
        notif.title,
        notif.message,
        notif.orderNumber || null,
        notif.read ? 1 : 0,
        notif.createdAt,
      ]
    );
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

export async function markNotificationsReadInCloudflare(
  snapshot?: StoreSnapshotState
): Promise<void> {
  if (isCloudflareD1Configured()) {
    await ensureCloudflareD1Schema();
    await executeCloudflareD1Query(`UPDATE notifications SET read = 1`);
  }
  if (snapshot && isCloudflareKvConfigured()) {
    await putCloudflareKvSnapshot(snapshot);
  }
}

function sqlLiteral(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '0';
  }
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Generates an idempotent SQLite/Cloudflare D1 SQL dump containing schema DDL
 * and INSERT OR REPLACE statements for all store tables so data can be pushed
 * to Cloudflare D1 via `wrangler d1 execute ... --remote --file=...`.
 */
export function buildCloudflareD1SqlDump(state: StoreSnapshotState): string {
  const lines: string[] = [
    `-- Aghwar Oud Cloudflare D1 Backup & Seed SQL`,
    `-- Generated at ${new Date().toISOString()}`,
    `-- Execute remotely: npx wrangler d1 execute aghwar-oud-db --remote --file=./aghwar-cloudflare-backup.sql`,
    ``,
    ...CLOUDFLARE_D1_DDL.map((ddl) => `${ddl.trim()};`),
    ``,
    `INSERT OR REPLACE INTO store_settings (key, value) VALUES ('next_order_seq', ${sqlLiteral(
      String(state.nextOrderSeq)
    )});`,
    `INSERT OR REPLACE INTO store_settings (key, value) VALUES ('products_json', ${sqlLiteral(
      JSON.stringify(state.products)
    )});`,
    ``,
  ];

  for (const c of state.customers) {
    lines.push(
      `INSERT OR REPLACE INTO customers (uid, email, display_name, phone, city, address, language, theme, marketing_opt_in, order_updates, restock_alerts, flash_offers, new_arrivals, auth_provider, created_at, updated_at) VALUES (${[
        sqlLiteral(c.uid),
        sqlLiteral(c.email.trim().toLowerCase()),
        sqlLiteral(c.displayName),
        sqlLiteral(c.phone),
        sqlLiteral(c.city),
        sqlLiteral(c.address),
        sqlLiteral(c.language),
        sqlLiteral(c.theme),
        c.marketingOptIn ? 1 : 0,
        c.orderUpdates ? 1 : 0,
        c.restockAlerts ? 1 : 0,
        c.flashOffers ? 1 : 0,
        c.newArrivals ? 1 : 0,
        sqlLiteral(c.authProvider || 'email'),
        sqlLiteral(c.createdAt),
        sqlLiteral(c.updatedAt),
      ].join(', ')});`
    );
  }

  for (const o of state.orders) {
    lines.push(
      `INSERT OR REPLACE INTO orders (order_number, user_id, customer_email, customer_name, customer_phone, customer_city, customer_address, customer_notes, payment_method, payment_label, status, subtotal, shipping_fee, cod_fee, vat_included, total, items_json, installments_json, created_at, updated_at) VALUES (${[
        sqlLiteral(o.orderNumber),
        sqlLiteral(o.userId || ''),
        sqlLiteral(o.customerEmail || ''),
        sqlLiteral(o.customer.fullName),
        sqlLiteral(o.customer.phone),
        sqlLiteral(o.customer.city),
        sqlLiteral(o.customer.address),
        sqlLiteral(o.customer.notes || ''),
        sqlLiteral(o.paymentMethod),
        sqlLiteral(o.paymentLabel),
        sqlLiteral(o.status),
        sqlLiteral(o.subtotal),
        sqlLiteral(o.shippingFee),
        sqlLiteral(o.codFee),
        sqlLiteral(o.vatIncluded),
        sqlLiteral(o.total),
        sqlLiteral(JSON.stringify(o.items)),
        o.installments ? sqlLiteral(JSON.stringify(o.installments)) : 'NULL',
        sqlLiteral(o.createdAt),
        sqlLiteral(o.createdAt),
      ].join(', ')});`
    );
  }

  for (const offer of state.offers) {
    lines.push(
      `INSERT OR REPLACE INTO offers (id, title, message, promo_code, discount_percent, target_segment, recipient_count, active, created_by_uid, created_at) VALUES (${[
        sqlLiteral(offer.id),
        sqlLiteral(offer.title),
        sqlLiteral(offer.message),
        sqlLiteral(offer.promoCode),
        sqlLiteral(offer.discountPercent),
        sqlLiteral(offer.targetSegment),
        sqlLiteral(offer.recipientCount),
        offer.active ? 1 : 0,
        sqlLiteral(offer.createdByUid),
        sqlLiteral(offer.createdAt),
      ].join(', ')});`
    );
  }

  for (const sub of state.restockSubscriptions) {
    lines.push(
      `INSERT OR REPLACE INTO restock_subscriptions (id, user_id, customer_email, product_id, product_name, variant_id, phone, created_at) VALUES (${[
        sqlLiteral(sub.id || `${sub.productId}-${sub.variantId}-${sub.createdAt}`),
        sqlLiteral(sub.userId || ''),
        sqlLiteral(sub.customerEmail || ''),
        sqlLiteral(sub.productId),
        sqlLiteral(sub.productName || ''),
        sqlLiteral(sub.variantId),
        sqlLiteral(sub.phone),
        sqlLiteral(sub.createdAt),
      ].join(', ')});`
    );
  }

  for (const n of state.notifications) {
    lines.push(
      `INSERT OR REPLACE INTO notifications (id, type, title, message, order_number, read, created_at) VALUES (${[
        sqlLiteral(n.id),
        sqlLiteral(n.type),
        sqlLiteral(n.title),
        sqlLiteral(n.message),
        n.orderNumber ? sqlLiteral(n.orderNumber) : 'NULL',
        n.read ? 1 : 0,
        sqlLiteral(n.createdAt),
      ].join(', ')});`
    );
  }

  return `${lines.join('\n')}\n`;
}
