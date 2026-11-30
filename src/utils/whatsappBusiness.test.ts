import test from 'node:test';
import assert from 'node:assert/strict';
import { Order, OrderStatus, PaymentMethodId } from '../types/store';
import {
  buildWhatsAppCloudPayload,
  buildWhatsAppDirectLink,
  buildWhatsAppOrderMessage,
  dispatchWhatsAppOrderAlert,
  normalizeSaudiWhatsAppPhone,
} from './whatsappBusiness';

const SAMPLE_ORDER: Order = {
  orderNumber: 'AGH-2045',
  createdAt: '2026-11-30T10:00:00.000Z',
  status: OrderStatus.CONFIRMED,
  paymentMethod: PaymentMethodId.MADA,
  paymentLabel: 'بطاقة مدى (Mada)',
  whatsappOptIn: true,
  customer: {
    fullName: 'عبدالله السبيعي',
    phone: '0551234567',
    city: 'الرياض',
    address: 'حي النرجس، شارع ريحانة بنت زيد',
  },
  items: [
    {
      productId: 'moroki-super',
      variantId: 'oz',
      name: 'عود مروكي سوبر فاخر',
      variantLabel: 'أوقية (28 جرام)',
      price: 320,
      quantity: 1,
      image: '/icon.svg',
    },
  ],
  subtotal: 320,
  shippingFee: 0,
  codFee: 0,
  vatIncluded: 41.74,
  total: 320,
};

test('normalizeSaudiWhatsAppPhone converts 05, +9665, and 009665 numbers to E.164 digits', () => {
  assert.equal(normalizeSaudiWhatsAppPhone('0551234567'), '966551234567');
  assert.equal(normalizeSaudiWhatsAppPhone('+966 55-123-4567'), '966551234567');
  assert.equal(normalizeSaudiWhatsAppPhone('00966551234567'), '966551234567');
  assert.equal(normalizeSaudiWhatsAppPhone('966551234567'), '966551234567');
  assert.equal(normalizeSaudiWhatsAppPhone('0111234567'), null);
  assert.equal(normalizeSaudiWhatsAppPhone('abc'), null);
});

test('buildWhatsAppOrderMessage formats Arabic order confirmation and shipping updates', () => {
  const confirmation = buildWhatsAppOrderMessage(SAMPLE_ORDER, 'order_confirmed', {
    storeName: 'أغوار العود',
    appUrl: 'https://aghwar-oud.pages.dev',
  });
  assert.match(confirmation, /#AGH-2045/);
  assert.match(confirmation, /عبدالله السبيعي/);
  assert.match(confirmation, /عود مروكي سوبر فاخر/);
  assert.match(confirmation, /https:\/\/aghwar-oud\.pages\.dev\/\?track=AGH-2045/);

  const shippedOrder: Order = { ...SAMPLE_ORDER, status: OrderStatus.SHIPPED };
  const shippingMsg = buildWhatsAppOrderMessage(shippedOrder, 'status_update');
  assert.match(shippingMsg, /تم شحن طلبك/);
  assert.match(shippingMsg, /#AGH-2045/);
});

test('buildWhatsAppCloudPayload supports both text and template modes', () => {
  const textPayload = buildWhatsAppCloudPayload('966551234567', 'مرحباً', SAMPLE_ORDER);
  assert.equal(textPayload.messaging_product, 'whatsapp');
  assert.equal(textPayload.type, 'text');
  assert.equal(textPayload.to, '966551234567');

  const templatePayload = buildWhatsAppCloudPayload('966551234567', 'مرحباً', SAMPLE_ORDER, {
    templateName: 'order_status_ar',
    templateLang: 'ar',
  });
  assert.equal(templatePayload.type, 'template');
  assert.equal((templatePayload.template as { name: string }).name, 'order_status_ar');
});

test('dispatchWhatsAppOrderAlert returns fallback_ready with valid wa.me URL when credentials are unset', async () => {
  const log = await dispatchWhatsAppOrderAlert(SAMPLE_ORDER, 'order_confirmed', {});
  assert.equal(log.deliveryStatus, 'fallback_ready');
  assert.equal(log.mode, 'wa_link_fallback');
  assert.equal(log.recipientPhone, '966551234567');
  assert.ok(log.waLink.startsWith('https://wa.me/966551234567?text='));
  assert.equal(buildWhatsAppDirectLink('0551234567', 'hi'), 'https://wa.me/966551234567?text=hi');
});

test('dispatchWhatsAppOrderAlert sends POST to Meta Graph API when credentials are configured', async () => {
  let capturedUrl = '';
  let capturedAuth = '';
  const mockFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedAuth = String((init?.headers as Record<string, string>)?.Authorization || '');
    return new Response(
      JSON.stringify({ messages: [{ id: 'wamid.HBgNOTY2NTUxMjM0NTY3FQIAERgSMTIz' }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const log = await dispatchWhatsAppOrderAlert(
    { ...SAMPLE_ORDER, status: OrderStatus.SHIPPED },
    'status_update',
    {
      accessToken: 'test-token-123',
      phoneNumberId: '10495827361',
      apiVersion: 'v21.0',
    },
    mockFetch
  );

  assert.equal(capturedUrl, 'https://graph.facebook.com/v21.0/10495827361/messages');
  assert.equal(capturedAuth, 'Bearer test-token-123');
  assert.equal(log.deliveryStatus, 'sent');
  assert.equal(log.mode, 'cloud_api');
  assert.equal(log.messageId, 'wamid.HBgNOTY2NTUxMjM0NTY3FQIAERgSMTIz');
});

test('dispatchWhatsAppOrderAlert handles Meta API failure gracefully without throwing', async () => {
  const mockFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ error: { message: 'Invalid OAuth access token' } }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });

  const log = await dispatchWhatsAppOrderAlert(
    SAMPLE_ORDER,
    'order_confirmed',
    {
      accessToken: 'expired-token',
      phoneNumberId: '10495827361',
    },
    mockFetch
  );

  assert.equal(log.deliveryStatus, 'failed');
  assert.equal(log.mode, 'cloud_api');
  assert.match(log.error || '', /Invalid OAuth access token/);
});
