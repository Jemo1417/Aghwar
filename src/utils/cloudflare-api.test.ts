import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, CloudflareEnv, D1DatabaseLike } from '../../functions/api/[[path]]';
import { OrderStatus, PaymentMethodId } from '../types/store';
import {
  signCustomerSession,
  STORE_OWNER_EMAIL,
  verifyCustomerSession,
} from './cloudflareAuth';

function createMemoryKV() {
  const store = new Map<string, string>();
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function createMemoryD1(): D1DatabaseLike {
  const settings = new Map<string, string>();
  const customers = new Map<string, Record<string, unknown>>();
  const orders = new Map<string, Record<string, unknown>>();
  const offers = new Map<string, Record<string, unknown>>();
  const restock = new Map<string, Record<string, unknown>>();
  const notifications = new Map<string, Record<string, unknown>>();

  return {
    prepare(query: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          if (query.includes('FROM store_settings WHERE key =')) {
            const val = settings.get(String(args[0]));
            return val !== undefined ? ({ value: val } as unknown as T) : null;
          }
          return null;
        },
        async all<T = Record<string, unknown>>() {
          if (query.includes('FROM store_settings')) {
            return {
              results: Array.from(settings.entries()).map(([key, value]) => ({
                key,
                value,
              })) as unknown as T[],
            };
          }
          if (query.includes('FROM customers')) {
            const list = Array.from(customers.values()).sort((a, b) =>
              String(b.updated_at).localeCompare(String(a.updated_at))
            );
            return { results: list as unknown as T[] };
          }
          if (query.includes('FROM orders')) {
            const list = Array.from(orders.values()).sort((a, b) =>
              String(b.created_at).localeCompare(String(a.created_at))
            );
            return { results: list as unknown as T[] };
          }
          if (query.includes('FROM offers')) {
            const list = Array.from(offers.values()).sort((a, b) =>
              String(b.created_at).localeCompare(String(a.created_at))
            );
            return { results: list as unknown as T[] };
          }
          if (query.includes('FROM notifications')) {
            const list = Array.from(notifications.values()).sort((a, b) =>
              String(b.created_at).localeCompare(String(a.created_at))
            );
            return { results: list as unknown as T[] };
          }
          if (query.includes('FROM restock_subscriptions')) {
            return { results: Array.from(restock.values()) as unknown as T[] };
          }
          return { results: [] };
        },
        async run() {
          if (query.startsWith('CREATE TABLE IF NOT EXISTS')) {
            return { success: true };
          }
          if (query.includes('INTO store_settings')) {
            const key = String(args[0]);
            const value = String(args[1]);
            if (query.includes('INSERT OR IGNORE') && settings.has(key)) {
              return { success: true };
            }
            settings.set(key, value);
            return { success: true };
          }
          if (query.includes('INTO customers')) {
            const email = String(args[1]);
            const existing = customers.get(email);
            customers.set(email, {
              uid: existing?.uid ?? args[0],
              email,
              display_name: args[2],
              phone: args[3],
              city: args[4],
              address: args[5],
              language: args[6],
              theme: args[7],
              marketing_opt_in: args[8],
              order_updates: args[9],
              restock_alerts: args[10],
              flash_offers: args[11],
              new_arrivals: args[12],
              auth_provider: args[13],
              created_at: existing?.created_at ?? args[14],
              updated_at: args[15],
            });
            return { success: true };
          }
          if (query.includes('INTO orders')) {
            const orderNumber = String(args[0]);
            if (query.includes('INSERT OR IGNORE') && orders.has(orderNumber)) {
              return { success: true };
            }
            orders.set(orderNumber, {
              order_number: orderNumber,
              user_id: args[1],
              customer_email: args[2],
              customer_name: args[3],
              customer_phone: args[4],
              customer_city: args[5],
              customer_address: args[6],
              customer_notes: args[7],
              payment_method: args[8],
              payment_label: args[9],
              status: args[10],
              subtotal: args[11],
              shipping_fee: args[12],
              cod_fee: args[13],
              vat_included: args[14],
              total: args[15],
              items_json: args[16],
              installments_json: args[17],
              created_at: args[18],
              updated_at: args[19],
            });
            return { success: true };
          }
          if (query.startsWith('UPDATE orders SET status =')) {
            const target = orders.get(String(args[2]));
            if (target) {
              target.status = args[0];
              target.updated_at = args[1];
            }
            return { success: true };
          }
          if (query.includes('INTO offers')) {
            offers.set(String(args[0]), {
              id: args[0],
              title: args[1],
              message: args[2],
              promo_code: args[3],
              discount_percent: args[4],
              target_segment: args[5],
              recipient_count: args[6],
              active: args[7],
              created_by_uid: args[8],
              created_at: args[9],
            });
            return { success: true };
          }
          if (query.startsWith('UPDATE offers SET active =')) {
            const target = offers.get(String(args[1]));
            if (target) {
              target.active = args[0];
            }
            return { success: true };
          }
          if (query.includes('INTO restock_subscriptions')) {
            restock.set(String(args[0]), {
              id: args[0],
              user_id: args[1],
              customer_email: args[2],
              product_id: args[3],
              product_name: args[4],
              variant_id: args[5],
              phone: args[6],
              created_at: args[7],
            });
            return { success: true };
          }
          if (query.includes('INTO notifications')) {
            const id = String(args[0]);
            if (query.includes('INSERT OR IGNORE') && notifications.has(id)) {
              return { success: true };
            }
            notifications.set(id, {
              id,
              type: args[1],
              title: args[2],
              message: args[3],
              order_number: args[4],
              read: args[5],
              created_at: args[6],
            });
            return { success: true };
          }
          if (query.startsWith('UPDATE notifications SET read = 1')) {
            for (const item of notifications.values()) {
              item.read = 1;
            }
            return { success: true };
          }
          return { success: true };
        },
      };
      return stmt;
    },
  };
}

test('Cloudflare session HMAC signing rejects tampered or expired tokens', async () => {
  const token = await signCustomerSession(
    { uid: 'u1', email: 'test@example.com', isAdmin: false, provider: 'email' },
    'test-secret'
  );
  const valid = await verifyCustomerSession(token, 'test-secret');
  assert.ok(valid);
  assert.equal(valid.email, 'test@example.com');

  const wrongSecret = await verifyCustomerSession(token, 'other-secret');
  assert.equal(wrongSecret, null);

  const expired = await signCustomerSession(
    { uid: 'u1', email: 'test@example.com', isAdmin: false, provider: 'email' },
    'test-secret',
    -1000
  );
  assert.equal(await verifyCustomerSession(expired, 'test-secret'), null);
});

test('Cloudflare Pages API detects D1 backend and serves full 16-item catalog', async () => {
  const env: CloudflareEnv = {
    DB: createMemoryD1(),
    STORE_KV: createMemoryKV(),
    SESSION_SECRET: 'cf-unit-secret',
  };

  const healthRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/health'),
    env,
  });
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as {
    ok: boolean;
    runtime: string;
    databaseBackend: string;
  };
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.runtime, 'cloudflare-pages');
  assert.equal(healthJson.databaseBackend, 'cloudflare-d1');

  const prodRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/products'),
    env,
  });
  assert.equal(prodRes.status, 200);
  const prodJson = (await prodRes.json()) as { products: Array<{ id: string }> };
  assert.equal(prodJson.products.length, 16);
});

test('Cloudflare D1 persists signed-in customer, blocks non-admin access, and delivers admin offers', async () => {
  const env: CloudflareEnv = {
    DB: createMemoryD1(),
    SESSION_SECRET: 'cf-unit-secret',
    ADMIN_ACCESS_KEY: 'owner-secret-2026',
  };

  // 1. Customer registers / signs in with email
  const loginRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'fahad@example.com',
        displayName: 'فهد القحطاني',
        phone: '0551234567',
        profile: { city: 'جدة', marketingOptIn: true },
      }),
    }),
    env,
  });
  assert.equal(loginRes.status, 200);
  const loginJson = (await loginRes.json()) as {
    sessionToken: string;
    databaseBackend: string;
    user: { uid: string; email: string; isAdmin: boolean };
  };
  assert.equal(loginJson.databaseBackend, 'cloudflare-d1');
  assert.equal(loginJson.user.isAdmin, false);

  // 2. Customer updates shipping address & preferences
  const updateRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.sessionToken}`,
      },
      body: JSON.stringify({
        profile: {
          displayName: 'فهد القحطاني',
          phone: '0551234567',
          city: 'الرياض',
          address: 'حي النرجس',
          marketingOptIn: true,
        },
        preferences: { flashOffers: true, restockAlerts: true },
      }),
    }),
    env,
  });
  assert.equal(updateRes.status, 200);

  // 3. Reload session check (/api/customers/me) returns persisted Cloudflare D1 data
  const meRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers/me', {
      headers: { Authorization: `Bearer ${loginJson.sessionToken}` },
    }),
    env,
  });
  const meJson = (await meRes.json()) as {
    authenticated: boolean;
    profile: { city: string; address: string };
  };
  assert.equal(meJson.authenticated, true);
  assert.equal(meJson.profile.city, 'الرياض');
  assert.equal(meJson.profile.address, 'حي النرجس');

  // 4. Customer cannot read full customers directory or publish offers
  const forbiddenCustomers = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers', {
      headers: { Authorization: `Bearer ${loginJson.sessionToken}` },
    }),
    env,
  });
  assert.equal(forbiddenCustomers.status, 403);

  const forbiddenOffer = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/offers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginJson.sessionToken}`,
      },
      body: JSON.stringify({ title: 'Fake Offer', message: 'Should fail', promoCode: 'NO', discountPercent: 50 }),
    }),
    env,
  });
  assert.equal(forbiddenOffer.status, 403);

  // 5. Spoofing owner email without ADMIN_ACCESS_KEY returns 403
  const spoofAdminRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: STORE_OWNER_EMAIL }),
    }),
    env,
  });
  assert.equal(spoofAdminRes.status, 403);

  // 6. Real store owner logs in with valid ADMIN_ACCESS_KEY
  const adminLoginRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: STORE_OWNER_EMAIL,
        adminKey: 'owner-secret-2026',
      }),
    }),
    env,
  });
  assert.equal(adminLoginRes.status, 200);
  const adminJson = (await adminLoginRes.json()) as {
    sessionToken: string;
    user: { isAdmin: boolean };
  };
  assert.equal(adminJson.user.isAdmin, true);

  // 7. Admin fetches customers and publishes promotional offer in Cloudflare D1
  const custListRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/customers', {
      headers: { Authorization: `Bearer ${adminJson.sessionToken}` },
    }),
    env,
  });
  assert.equal(custListRes.status, 200);
  const custListJson = (await custListRes.json()) as {
    customers: Array<{ email: string }>;
  };
  assert.ok(custListJson.customers.some((c) => c.email === 'fahad@example.com'));

  const publishRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/offers', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminJson.sessionToken}`,
      },
      body: JSON.stringify({
        title: 'خصم خاص لعملاء أغوار العود',
        message: 'خصم 20% على دهن العود الكمبودي والمجموعات الفاخرة.',
        promoCode: 'CF20',
        discountPercent: 20,
        targetSegment: 'all_subscribers',
      }),
    }),
    env,
  });
  assert.equal(publishRes.status, 201);

  // 8. Customer receives published offer from Cloudflare D1
  const custOffersRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/offers', {
      headers: { Authorization: `Bearer ${loginJson.sessionToken}` },
    }),
    env,
  });
  assert.equal(custOffersRes.status, 200);
  const custOffersJson = (await custOffersRes.json()) as {
    offers: Array<{ promoCode: string; title: string }>;
  };
  assert.equal(custOffersJson.offers.length, 1);
  assert.equal(custOffersJson.offers[0].promoCode, 'CF20');
});

test('Cloudflare Pages API creates orders linked to customer, enforces free shipping > 299, and updates status', async () => {
  const env: CloudflareEnv = { STORE_KV: createMemoryKV(), SESSION_SECRET: 'kv-secret' };

  const orderRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          {
            productId: 'comprehensive-bundle-5',
            variantId: 'bundle-5',
            name: 'المجموعة الشاملة',
            variantLabel: 'المجموعة الخماسية الشاملة',
            price: 319,
            quantity: 1,
            image: '/images/salla/1050067606.webp',
          },
        ],
        customer: {
          fullName: 'سارة القحطاني',
          phone: '0551234567',
          city: 'الرياض',
          address: 'حي الياسمين',
        },
        paymentMethod: PaymentMethodId.MADA,
      }),
    }),
    env,
  });

  assert.equal(orderRes.status, 201);
  const created = (await orderRes.json()) as {
    order: { orderNumber: string; shippingFee: number; total: number; status: OrderStatus };
  };
  assert.equal(created.order.shippingFee, 0);
  assert.equal(created.order.total, 319);
  assert.equal(created.order.status, OrderStatus.CONFIRMED);

  const patchRes = await onRequest({
    request: new Request(
      `https://aghwar-oud.pages.dev/api/orders/${created.order.orderNumber}/status`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: OrderStatus.SHIPPED }),
      }
    ),
    env,
  });
  assert.equal(patchRes.status, 200);
  const patched = (await patchRes.json()) as { order: { status: OrderStatus } };
  assert.equal(patched.order.status, OrderStatus.SHIPPED);
});

test('Cloudflare Pages API SSE stream endpoint responds cleanly with event-stream header', async () => {
  const env: CloudflareEnv = { STORE_KV: createMemoryKV() };
  const sseRes = await onRequest({
    request: new Request('https://aghwar-oud.pages.dev/api/notifications/stream'),
    env,
  });
  assert.equal(sseRes.status, 200);
  assert.match(sseRes.headers.get('Content-Type') || '', /text\/event-stream/);
  const text = await sseRes.text();
  assert.match(text, /event: connected/);
});
