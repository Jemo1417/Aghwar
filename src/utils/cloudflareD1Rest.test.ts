import assert from 'node:assert/strict';
import test from 'node:test';
import { NotificationType, OrderStatus, PaymentMethodId } from '../types/store.ts';
import {
  buildCloudflareD1SqlDump,
  getActiveCloudflareBackend,
  isCloudflareD1Configured,
  isCloudflareKvConfigured,
} from './cloudflareD1Rest.ts';

test('getActiveCloudflareBackend detects local-file, cloudflare-kv, and cloudflare-d1 cleanly', () => {
  const origAccount = process.env.CLOUDFLARE_ACCOUNT_ID;
  const origToken = process.env.CLOUDFLARE_API_TOKEN;
  const origD1 = process.env.CLOUDFLARE_D1_DATABASE_ID;
  const origKv = process.env.CLOUDFLARE_KV_NAMESPACE_ID;

  try {
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.CLOUDFLARE_D1_DATABASE_ID;
    delete process.env.CLOUDFLARE_KV_NAMESPACE_ID;

    assert.equal(isCloudflareD1Configured(), false);
    assert.equal(isCloudflareKvConfigured(), false);
    assert.equal(getActiveCloudflareBackend(), 'local-file');

    process.env.CLOUDFLARE_ACCOUNT_ID = 'acc-123';
    process.env.CLOUDFLARE_API_TOKEN = 'tok-123';
    process.env.CLOUDFLARE_KV_NAMESPACE_ID = 'kv-123';
    assert.equal(getActiveCloudflareBackend(), 'cloudflare-kv');

    process.env.CLOUDFLARE_D1_DATABASE_ID = 'd1-123';
    assert.equal(getActiveCloudflareBackend(), 'cloudflare-d1');
  } finally {
    if (origAccount === undefined) delete process.env.CLOUDFLARE_ACCOUNT_ID;
    else process.env.CLOUDFLARE_ACCOUNT_ID = origAccount;

    if (origToken === undefined) delete process.env.CLOUDFLARE_API_TOKEN;
    else process.env.CLOUDFLARE_API_TOKEN = origToken;

    if (origD1 === undefined) delete process.env.CLOUDFLARE_D1_DATABASE_ID;
    else process.env.CLOUDFLARE_D1_DATABASE_ID = origD1;

    if (origKv === undefined) delete process.env.CLOUDFLARE_KV_NAMESPACE_ID;
    else process.env.CLOUDFLARE_KV_NAMESPACE_ID = origKv;
  }
});

test('buildCloudflareD1SqlDump escapes single quotes safely and emits DDL + inserts for all tables', () => {
  const sql = buildCloudflareD1SqlDump({
    nextOrderSeq: 1050,
    products: [],
    customers: [
      {
        uid: 'u-1',
        email: 'User@Example.COM',
        displayName: "O'Connor العميل",
        phone: '0550001111',
        city: 'الرياض',
        address: "حي 'النرجس'",
        language: 'ar',
        theme: 'light',
        marketingOptIn: true,
        orderUpdates: true,
        restockAlerts: true,
        flashOffers: true,
        newArrivals: true,
        authProvider: 'google',
        createdAt: '2026-11-14T00:00:00.000Z',
        updatedAt: '2026-11-14T00:00:00.000Z',
      },
    ],
    orders: [
      {
        orderNumber: 'AGH-1049',
        userId: 'u-1',
        customerEmail: 'user@example.com',
        createdAt: '2026-11-14T00:00:00.000Z',
        status: OrderStatus.CONFIRMED,
        paymentMethod: PaymentMethodId.MADA,
        paymentLabel: 'مدى',
        customer: {
          fullName: 'أحمد',
          phone: '0550001111',
          city: 'جدة',
          address: 'شارع التحلية',
        },
        items: [],
        subtotal: 300,
        shippingFee: 0,
        codFee: 0,
        vatIncluded: 39.13,
        total: 300,
      },
    ],
    offers: [
      {
        id: 'off-1',
        title: 'عرض خاص',
        message: 'خصم 15%',
        promoCode: 'OUD15',
        discountPercent: 15,
        targetSegment: 'all_subscribers',
        recipientCount: 1,
        active: true,
        createdByUid: 'owner',
        createdAt: '2026-11-14T00:00:00.000Z',
      },
    ],
    restockSubscriptions: [],
    notifications: [
      {
        id: 'n-1',
        type: NotificationType.ORDER,
        title: 'تأكيد طلب',
        message: 'تم التأكيد',
        orderNumber: 'AGH-1049',
        read: false,
        createdAt: '2026-11-14T00:00:00.000Z',
      },
    ],
  });

  assert.match(sql, /CREATE TABLE IF NOT EXISTS customers/);
  assert.match(sql, /'user@example\.com'/);
  assert.match(sql, /'O''Connor العميل'/);
  assert.match(sql, /'حي ''النرجس'''/);
  assert.match(sql, /INSERT OR REPLACE INTO orders/);
  assert.match(sql, /INSERT OR REPLACE INTO offers/);
  assert.match(sql, /INSERT OR REPLACE INTO notifications/);
});
