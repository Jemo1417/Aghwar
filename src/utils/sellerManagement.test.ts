import test from 'node:test';
import assert from 'node:assert/strict';
import { STORE_PRODUCTS } from '../data/products';
import { CategoryId, CustomerSubscriber, Order, OrderStatus, PaymentMethodId } from '../types/store';
import {
  buildCustomersCsv,
  buildOrdersCsv,
  collectAllProductReviews,
  computeSellerOverviewMetrics,
  DEFAULT_STORE_SETTINGS,
  filterSellerOrders,
  filterSellerProducts,
  mergeStoreSettings,
  validateAndBuildProduct,
} from './sellerManagement';

test('mergeStoreSettings clamps shipping fees and preserves valid defaults', () => {
  const merged = mergeStoreSettings({
    freeShippingThreshold: -50,
    standardShippingFee: 35,
    codSurchargeFee: 999,
    announcementEnabled: false,
    enabledPaymentMethods: [],
  });
  assert.equal(merged.freeShippingThreshold, 0);
  assert.equal(merged.standardShippingFee, 35);
  assert.equal(merged.codSurchargeFee, 200);
  assert.equal(merged.announcementEnabled, false);
  assert.equal(merged.enabledPaymentMethods.length, DEFAULT_STORE_SETTINGS.enabledPaymentMethods.length);
});

test('validateAndBuildProduct rejects invalid inputs and builds clean product payload', () => {
  const invalid = validateAndBuildProduct({
    name: 'ع',
    category: CategoryId.NATURAL_OUD,
    origin: 'كمبوديا',
    description: 'وصف',
    variants: [{ label: 'تولة', price: 0, stock: 5 }],
  });
  assert.equal(invalid.valid, false);

  const valid = validateAndBuildProduct({
    name: 'دهن عود كمبودي فاخر',
    category: CategoryId.NATURAL_OUD,
    origin: 'كمبوديا',
    description: 'دهن عود معتق طبيعي 100%',
    featuredTag: 'إصدار محدود',
    variants: [{ label: 'ربع تولة', price: 240, compareAtPrice: 290, stock: 8 }],
  });
  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.product.categoryLabel, 'العود الطبيعي');
    assert.equal(valid.product.variants[0].price, 240);
    assert.equal(valid.product.variants[0].compareAtPrice, 290);
    assert.equal(valid.product.variants[0].stock, 8);
  }
});

test('computeSellerOverviewMetrics aggregates revenue, pending orders, and low stock items', () => {
  const todayIso = new Date().toISOString();
  const sampleOrders: Order[] = [
    {
      orderNumber: 'AGH-2001',
      createdAt: todayIso,
      status: OrderStatus.CONFIRMED,
      paymentMethod: PaymentMethodId.MADA,
      paymentLabel: 'مدى',
      customer: { fullName: 'سعد', phone: '0551112233', city: 'الرياض', address: 'العليا' },
      items: [
        {
          productId: STORE_PRODUCTS[0].id,
          variantId: STORE_PRODUCTS[0].variants[0].id,
          name: STORE_PRODUCTS[0].name,
          variantLabel: STORE_PRODUCTS[0].variants[0].label,
          price: 300,
          quantity: 2,
          image: STORE_PRODUCTS[0].image,
        },
      ],
      subtotal: 600,
      shippingFee: 0,
      codFee: 0,
      vatIncluded: 78.26,
      total: 600,
    },
    {
      orderNumber: 'AGH-2002',
      createdAt: '2026-01-10T10:00:00.000Z',
      status: OrderStatus.DELIVERED,
      paymentMethod: PaymentMethodId.TAMARA,
      paymentLabel: 'تمارا',
      customer: { fullName: 'نورة', phone: '0554445566', city: 'جدة', address: 'الروضة' },
      items: [],
      subtotal: 200,
      shippingFee: 29,
      codFee: 0,
      vatIncluded: 29.87,
      total: 229,
    },
  ];

  const customers: CustomerSubscriber[] = [
    {
      uid: 'u1',
      email: 'a@example.com',
      displayName: 'سعد',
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
      createdAt: todayIso,
      updatedAt: todayIso,
    },
  ];

  const metrics = computeSellerOverviewMetrics(STORE_PRODUCTS, sampleOrders, customers, [], new Date());
  assert.equal(metrics.totalRevenue, 829);
  assert.equal(metrics.todayRevenue, 600);
  assert.equal(metrics.pendingFulfillmentCount, 1);
  assert.equal(metrics.deliveredCount, 1);
  assert.equal(metrics.totalCustomers, 1);
  assert.equal(metrics.optedInCustomers, 1);
  assert.equal(metrics.topProducts[0].units, 2);
});

test('filterSellerProducts, filterSellerOrders, reviews collector, and CSV builders work accurately', () => {
  const filteredProds = filterSellerProducts(STORE_PRODUCTS, {
    search: 'موروكي',
    category: CategoryId.ALL,
    stockFilter: 'all',
  });
  assert.ok(filteredProds.length >= 1);

  const sampleOrders: Order[] = [
    {
      orderNumber: 'AGH-1042',
      createdAt: '2026-11-16T00:00:00.000Z',
      status: OrderStatus.SHIPPED,
      paymentMethod: PaymentMethodId.MADA,
      paymentLabel: 'مدى',
      customer: { fullName: 'عبدالعزيز اليامي', phone: '0551234567', city: 'الرياض', address: 'حي الملقا' },
      items: [],
      subtotal: 378,
      shippingFee: 0,
      codFee: 0,
      vatIncluded: 49.3,
      total: 378,
    },
  ];

  assert.equal(filterSellerOrders(sampleOrders, { search: 'اليامي', status: OrderStatus.SHIPPED }).length, 1);
  assert.equal(filterSellerOrders(sampleOrders, { status: OrderStatus.DELIVERED }).length, 0);

  const productsWithReviews = [
    {
      ...STORE_PRODUCTS[0],
      reviews: [
        {
          id: 'r1',
          userEmail: 'c@test.com',
          userName: 'خالد',
          rating: 5,
          comment: 'ممتاز',
          createdAt: '2026-11-16T01:00:00.000Z',
        },
      ],
    },
  ];
  const collected = collectAllProductReviews(productsWithReviews);
  assert.equal(collected.length, 1);
  assert.equal(collected[0].productId, STORE_PRODUCTS[0].id);

  const ordersCsv = buildOrdersCsv(sampleOrders);
  assert.ok(ordersCsv.startsWith('\uFEFF'));
  assert.ok(ordersCsv.includes('AGH-1042'));

  const customersCsv = buildCustomersCsv([]);
  assert.ok(customersCsv.startsWith('\uFEFF'));
});
