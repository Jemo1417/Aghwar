import test from 'node:test';
import assert from 'node:assert/strict';
import { Order, OrderStatus, PaymentMethodId } from '../types/store';
import {
  buildDailySalesSeries,
  buildWeeklySalesSeries,
  calculateSalesKpis,
} from './salesAnalytics';

function makeOrder(
  orderNumber: string,
  createdAt: string,
  total: number,
  quantity = 1
): Order {
  return {
    orderNumber,
    createdAt,
    status: OrderStatus.CONFIRMED,
    paymentMethod: PaymentMethodId.MADA,
    paymentLabel: 'مدى',
    customer: {
      fullName: 'سارة العلي',
      phone: '0551234567',
      city: 'الرياض',
      address: 'حي العليا',
    },
    items: [
      {
        productId: 'blue-kalimantan',
        variantId: 'ounce',
        name: 'كلمنتان',
        variantLabel: 'أوقية',
        price: total / quantity,
        quantity,
        image: '/images/products/kalimantan.jpg',
      },
    ],
    subtotal: total,
    shippingFee: 0,
    codFee: 0,
    vatIncluded: Math.round((total - total / 1.15) * 100) / 100,
    total,
  };
}

test('buildDailySalesSeries aggregates same-day Cloudflare orders and pads zero days chronologically', () => {
  const now = new Date(2026, 10, 14, 15, 0, 0); // Sat Nov 14, 2026
  const orders: Order[] = [
    makeOrder('AGH-1001', new Date(2026, 10, 14, 10, 0, 0).toISOString(), 219, 1),
    makeOrder('AGH-1002', new Date(2026, 10, 14, 13, 30, 0).toISOString(), 95, 2),
    makeOrder('AGH-1003', new Date(2026, 10, 12, 18, 0, 0).toISOString(), 319, 1),
    makeOrder('AGH-OLD', new Date(2026, 9, 1, 12, 0, 0).toISOString(), 500, 3),
    makeOrder('AGH-BAD', 'not-a-valid-date', 999, 1),
  ];

  const series = buildDailySalesSeries(orders, { days: 7, now, language: 'ar' });
  assert.equal(series.length, 7);
  assert.equal(series[0].key, '2026-11-08');
  assert.equal(series[6].key, '2026-11-14');

  const nov12 = series.find((p) => p.key === '2026-11-12');
  const nov13 = series.find((p) => p.key === '2026-11-13');
  const nov14 = series.find((p) => p.key === '2026-11-14');

  assert.equal(nov12?.revenue, 319);
  assert.equal(nov12?.ordersCount, 1);
  assert.equal(nov13?.revenue, 0);
  assert.equal(nov13?.ordersCount, 0);
  assert.equal(nov14?.revenue, 314);
  assert.equal(nov14?.ordersCount, 2);
  assert.equal(nov14?.itemsCount, 3);
});

test('buildWeeklySalesSeries groups orders into Sunday-aligned weeks', () => {
  const now = new Date(2026, 10, 14, 15, 0, 0); // Week starts Sun Nov 8, 2026
  const orders: Order[] = [
    makeOrder('AGH-W0-A', new Date(2026, 10, 14, 9, 0, 0).toISOString(), 319, 1),
    makeOrder('AGH-W0-B', new Date(2026, 10, 9, 11, 0, 0).toISOString(), 181, 2),
    makeOrder('AGH-W1', new Date(2026, 10, 5, 14, 0, 0).toISOString(), 250, 1), // Week of Nov 1
    makeOrder('AGH-W2', new Date(2026, 9, 27, 14, 0, 0).toISOString(), 420, 2), // Week of Oct 25
  ];

  const series = buildWeeklySalesSeries(orders, { weeks: 4, now, language: 'ar' });
  assert.equal(series.length, 4);
  assert.equal(series[0].key, '2026-10-18');
  assert.equal(series[1].key, '2026-10-25');
  assert.equal(series[1].revenue, 420);
  assert.equal(series[2].key, '2026-11-01');
  assert.equal(series[2].revenue, 250);
  assert.equal(series[3].key, '2026-11-08');
  assert.equal(series[3].label, 'هذا الأسبوع');
  assert.equal(series[3].revenue, 500);
  assert.equal(series[3].ordersCount, 2);
  assert.equal(series[3].itemsCount, 3);
});

test('calculateSalesKpis computes total revenue, average order value, today, and this week totals', () => {
  const now = new Date(2026, 10, 14, 15, 0, 0);
  const orders: Order[] = [
    makeOrder('AGH-1', new Date(2026, 10, 14, 11, 0, 0).toISOString(), 200, 2),
    makeOrder('AGH-2', new Date(2026, 10, 10, 11, 0, 0).toISOString(), 100, 1),
    makeOrder('AGH-3', new Date(2026, 10, 2, 11, 0, 0).toISOString(), 300, 3),
  ];

  const kpis = calculateSalesKpis(orders, now);
  assert.equal(kpis.totalRevenue, 600);
  assert.equal(kpis.totalOrders, 3);
  assert.equal(kpis.averageOrderValue, 200);
  assert.equal(kpis.todayRevenue, 200);
  assert.equal(kpis.thisWeekRevenue, 300);
  assert.equal(kpis.totalUnitsSold, 6);

  const emptyKpis = calculateSalesKpis([], now);
  assert.equal(emptyKpis.totalRevenue, 0);
  assert.equal(emptyKpis.averageOrderValue, 0);
});
