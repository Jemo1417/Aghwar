import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartSummary,
  calculateTamaraInstallments,
  clampBlueprintString,
  detectCardBrand,
  filterCustomersBySegment,
  filterProducts,
  isOfferVisibleToCustomer,
  sanitizeFirestoreId,
  validateCardInput,
  validateOfferCampaignInput,
  validateSaudiPhone,
} from './commerce';
import { buildShareLinks } from './i18n';
import { CategoryId, CustomerSubscriber, PaymentMethodId } from '../types/store';
import { STORE_PRODUCTS } from '../data/products';

test('calculateCartSummary applies shipping up to 299 SAR and free shipping over 299 SAR', () => {
  const belowThreshold = calculateCartSummary([
    {
      productId: 'moroki-super-oud',
      variantId: 'uqiyah-28',
      name: 'عود مروكي',
      variantLabel: 'أوقية',
      price: 240,
      quantity: 1,
      image: '',
    },
  ]);

  assert.equal(belowThreshold.subtotal, 240);
  assert.equal(belowThreshold.shippingFee, 29);
  assert.equal(belowThreshold.total, 269);
  assert.equal(belowThreshold.remainingForFreeShipping, 60);

  const atBoundary = calculateCartSummary([
    {
      productId: 'moroki-super-oud',
      variantId: 'uqiyah-28',
      name: 'عود مروكي',
      variantLabel: 'أوقية',
      price: 299,
      quantity: 1,
      image: '',
    },
  ]);

  assert.equal(atBoundary.shippingFee, 29);
  assert.equal(atBoundary.total, 328);
  assert.equal(atBoundary.remainingForFreeShipping, 1);

  const aboveThreshold = calculateCartSummary([
    {
      productId: 'mabkhara-gift-set',
      variantId: 'classic-set',
      name: 'طقم مبخرة الجوز والنحاس',
      variantLabel: 'الطقم الكلاسيكي',
      price: 340,
      quantity: 1,
      image: '',
    },
  ]);

  assert.equal(aboveThreshold.shippingFee, 0);
  assert.equal(aboveThreshold.total, 340);
  assert.equal(aboveThreshold.remainingForFreeShipping, 0);
});

test('calculateCartSummary adds COD surcharge only for COD payments', () => {
  const codSummary = calculateCartSummary(
    [
      {
        productId: 'aghwar-signature-edp',
        variantId: 'edp-100',
        name: 'عطر أغوار الخاص',
        variantLabel: '100 مل',
        price: 460,
        quantity: 1,
        image: '',
      },
    ],
    PaymentMethodId.COD
  );

  assert.equal(codSummary.codFee, 15);
  assert.equal(codSummary.total, 475);
});

test('calculateTamaraInstallments splits odd halala totals cleanly so sum equals total', () => {
  const plan = calculateTamaraInstallments(399.99, 4);
  assert.equal(plan.count, 4);
  assert.equal(plan.amounts.length, 4);
  const sum = Math.round(plan.amounts.reduce((a, b) => a + b, 0) * 100) / 100;
  assert.equal(sum, 399.99);
});

test('validateSaudiPhone accepts valid 05 and +9665 numbers and rejects invalid ones', () => {
  assert.equal(validateSaudiPhone('0501234567'), true);
  assert.equal(validateSaudiPhone('+966501234567'), true);
  assert.equal(validateSaudiPhone('050 123 4567'), true);
  assert.equal(validateSaudiPhone('0401234567'), false);
  assert.equal(validateSaudiPhone('050123'), false);
});

test('detectCardBrand and validateCardInput verify Luhn, Mada BINs, and expiry dates', () => {
  // 4407... is a Mada BIN; generate a valid Luhn number starting with 4407
  assert.equal(detectCardBrand('4407123456789012'), 'mada');
  const validMada = validateCardInput(
    {
      cardNumber: '4407 0000 0000 0001',
      expiry: '12/29',
      cvv: '123',
      holderName: 'Fahad Alotaibi',
    },
    new Date('2026-11-14')
  );
  assert.equal(validMada.valid, true);
  assert.equal(validMada.brand, 'mada');

  const expiredCard = validateCardInput(
    {
      cardNumber: '4407 0000 0000 0001',
      expiry: '01/25',
      cvv: '123',
      holderName: 'Fahad Alotaibi',
    },
    new Date('2026-11-14')
  );
  assert.equal(expiredCard.valid, false);
});

test('filterProducts filters across all 7 categories, Arabic/SKU search normalization, and price sorting', () => {
  assert.equal(STORE_PRODUCTS.length, 16);

  const enhancedOud = filterProducts(STORE_PRODUCTS, CategoryId.ENHANCED_OUD, '', 'price-asc');
  assert.equal(enhancedOud.length, 5);
  assert.ok(enhancedOud[0].variants[0].price <= enhancedOud[1].variants[0].price);

  const bundles = filterProducts(STORE_PRODUCTS, CategoryId.BUNDLES, '', 'featured');
  assert.equal(bundles.length, 2);

  const kalamantanMatches = filterProducts(STORE_PRODUCTS, CategoryId.ALL, 'كلمنتان', 'featured');
  assert.ok(kalamantanMatches.some((p) => p.id === 'kalamantan-blue-oud'));
  assert.ok(kalamantanMatches.some((p) => p.id === 'daqqat-kalamantan-grade1'));
  assert.ok(kalamantanMatches.some((p) => p.id === 'kalamantan-natural-oud'));

  const skuMatches = filterProducts(STORE_PRODUCTS, CategoryId.ALL, 'S20', 'featured');
  assert.equal(skuMatches.length, 1);
  assert.equal(skuMatches[0].id, 'moroki-super-natural');
});

test('buildShareLinks generates deep-linked product URL and valid social share intents', () => {
  const links = buildShareLinks('https://aghwar.sa/?foo=1#catalog', 'دهن عود كمبودي', 'cambodian-royal-oud');
  assert.equal(links.url, 'https://aghwar.sa/?product=cambodian-royal-oud');
  assert.ok(links.whatsapp.startsWith('https://wa.me/?text='));
  assert.ok(links.twitter.includes('https%3A%2F%2Faghwar.sa%2F%3Fproduct%3Dcambodian-royal-oud'));
  assert.ok(links.telegram.startsWith('https://t.me/share/url?url='));
  assert.ok(links.facebook.startsWith('https://www.facebook.com/sharer/sharer.php?u='));
});

test('filterCustomersBySegment and isOfferVisibleToCustomer respect marketingOptIn and channel toggles', () => {
  const subscribers: CustomerSubscriber[] = [
    {
      uid: 'u1',
      email: 'a@example.com',
      displayName: 'أحمد',
      phone: '0551112233',
      city: 'الرياض',
      address: '',
      language: 'ar',
      theme: 'light',
      marketingOptIn: true,
      orderUpdates: true,
      restockAlerts: true,
      flashOffers: true,
      newArrivals: true,
      createdAt: '2026-11-14T00:00:00Z',
      updatedAt: '2026-11-14T00:00:00Z',
    },
    {
      uid: 'u2',
      email: 'b@example.com',
      displayName: 'سارة',
      phone: '0554445566',
      city: 'جدة',
      address: '',
      language: 'ar',
      theme: 'light',
      marketingOptIn: false,
      orderUpdates: true,
      restockAlerts: true,
      flashOffers: true,
      newArrivals: true,
      createdAt: '2026-11-14T00:00:00Z',
      updatedAt: '2026-11-14T00:00:00Z',
    },
    {
      uid: 'u3',
      email: 'c@example.com',
      displayName: 'فهد',
      phone: '0557778899',
      city: 'الدمام',
      address: '',
      language: 'ar',
      theme: 'dark',
      marketingOptIn: true,
      orderUpdates: true,
      restockAlerts: false,
      flashOffers: true,
      newArrivals: true,
      createdAt: '2026-11-14T00:00:00Z',
      updatedAt: '2026-11-14T00:00:00Z',
    },
  ];

  assert.deepEqual(
    filterCustomersBySegment(subscribers, 'all_subscribers').map((c) => c.uid),
    ['u1', 'u3']
  );
  assert.deepEqual(
    filterCustomersBySegment(subscribers, 'restock_alerts').map((c) => c.uid),
    ['u1']
  );
  assert.equal(isOfferVisibleToCustomer('flash_offers', false, true, true), false);
  assert.equal(isOfferVisibleToCustomer('flash_offers', true, true, false), true);
  assert.equal(isOfferVisibleToCustomer('restock_alerts', true, true, false), false);
});

test('validateOfferCampaignInput and blueprint sanitizers enforce bounds and safe Firestore IDs', () => {
  assert.equal(
    validateOfferCampaignInput({
      title: 'عرض نهاية الأسبوع',
      message: 'خصم 15% على جميع أنواع العود المحسن والطبيعي.',
      promoCode: 'OUD15',
      discountPercent: 15,
    }).valid,
    true
  );

  assert.equal(
    validateOfferCampaignInput({
      title: 'أب',
      message: 'خصم',
      promoCode: 'OUD15',
      discountPercent: 95,
    }).valid,
    false
  );

  assert.equal(clampBlueprintString('  مرحباً بكم في أغوار  ', 6), 'مرحباً');
  assert.equal(sanitizeFirestoreId('offer/123#test!'), 'offer-123-test-');
  assert.ok(sanitizeFirestoreId('x'.repeat(200)).length <= 128);
});


