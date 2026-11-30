import { LanguageCode, Order } from '../types/store';

export interface SalesChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  revenue: number;
  ordersCount: number;
  itemsCount: number;
}

export interface SalesKpis {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  todayRevenue: number;
  thisWeekRevenue: number;
  totalUnitsSold: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseOrderDate(raw: string): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfSundayWeek(date: Date): Date {
  const dayStart = startOfLocalDay(date);
  const diffToSunday = dayStart.getDay(); // 0 = Sunday
  dayStart.setDate(dayStart.getDate() - diffToSunday);
  return dayStart;
}

function countOrderItems(order: Order): number {
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
}

function formatDayShortLabel(date: Date, language: LanguageCode): string {
  const day = date.getDate();
  const month = date.getMonth() + 1;
  return language === 'en' ? `${month}/${day}` : `${day}/${month}`;
}

function formatDayFullLabel(date: Date, language: LanguageCode): string {
  return date.toLocaleDateString(language === 'en' ? 'en-US' : 'ar-SA', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function buildDailySalesSeries(
  orders: Order[],
  options?: {
    days?: number;
    now?: Date;
    language?: LanguageCode;
  }
): SalesChartPoint[] {
  const days = Math.max(1, Math.min(31, options?.days ?? 7));
  const now = options?.now ?? new Date();
  const language: LanguageCode = options?.language ?? 'ar';
  const todayStart = startOfLocalDay(now);

  const buckets = new Map<string, SalesChartPoint>();
  const orderedKeys: string[] = [];

  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - offset);
    const key = toLocalDayKey(d);
    orderedKeys.push(key);
    buckets.set(key, {
      key,
      label: formatDayShortLabel(d, language),
      fullLabel: formatDayFullLabel(d, language),
      revenue: 0,
      ordersCount: 0,
      itemsCount: 0,
    });
  }

  for (const order of orders) {
    const dt = parseOrderDate(order.createdAt);
    if (!dt) continue;
    const key = toLocalDayKey(dt);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.revenue = round2(bucket.revenue + Math.max(0, Number(order.total) || 0));
    bucket.ordersCount += 1;
    bucket.itemsCount += countOrderItems(order);
  }

  return orderedKeys.map((k) => buckets.get(k)!);
}

export function buildWeeklySalesSeries(
  orders: Order[],
  options?: {
    weeks?: number;
    now?: Date;
    language?: LanguageCode;
  }
): SalesChartPoint[] {
  const weeks = Math.max(1, Math.min(26, options?.weeks ?? 6));
  const now = options?.now ?? new Date();
  const language: LanguageCode = options?.language ?? 'ar';
  const currentWeekStart = startOfSundayWeek(now);

  const buckets = new Map<string, SalesChartPoint>();
  const orderedKeys: string[] = [];

  for (let offset = weeks - 1; offset >= 0; offset--) {
    const weekStart = new Date(currentWeekStart);
    weekStart.setDate(currentWeekStart.getDate() - offset * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const key = toLocalDayKey(weekStart);
    orderedKeys.push(key);

    const startLabel = formatDayShortLabel(weekStart, language);
    const endLabel = formatDayShortLabel(weekEnd, language);
    const isCurrentWeek = offset === 0;

    buckets.set(key, {
      key,
      label: isCurrentWeek
        ? language === 'en'
          ? 'This wk'
          : 'هذا الأسبوع'
        : startLabel,
      fullLabel:
        language === 'en'
          ? `Week ${startLabel} – ${endLabel}`
          : `أسبوع ${startLabel} – ${endLabel}`,
      revenue: 0,
      ordersCount: 0,
      itemsCount: 0,
    });
  }

  for (const order of orders) {
    const dt = parseOrderDate(order.createdAt);
    if (!dt) continue;
    const weekKey = toLocalDayKey(startOfSundayWeek(dt));
    const bucket = buckets.get(weekKey);
    if (!bucket) continue;
    bucket.revenue = round2(bucket.revenue + Math.max(0, Number(order.total) || 0));
    bucket.ordersCount += 1;
    bucket.itemsCount += countOrderItems(order);
  }

  return orderedKeys.map((k) => buckets.get(k)!);
}

export function calculateSalesKpis(orders: Order[], now: Date = new Date()): SalesKpis {
  const todayKey = toLocalDayKey(now);
  const currentWeekKey = toLocalDayKey(startOfSundayWeek(now));

  let totalRevenue = 0;
  let todayRevenue = 0;
  let thisWeekRevenue = 0;
  let totalUnitsSold = 0;

  for (const order of orders) {
    const amount = Math.max(0, Number(order.total) || 0);
    totalRevenue += amount;
    totalUnitsSold += countOrderItems(order);

    const dt = parseOrderDate(order.createdAt);
    if (!dt) continue;
    if (toLocalDayKey(dt) === todayKey) {
      todayRevenue += amount;
    }
    if (toLocalDayKey(startOfSundayWeek(dt)) === currentWeekKey) {
      thisWeekRevenue += amount;
    }
  }

  const totalOrders = orders.length;
  return {
    totalRevenue: round2(totalRevenue),
    totalOrders,
    averageOrderValue: totalOrders > 0 ? round2(totalRevenue / totalOrders) : 0,
    todayRevenue: round2(todayRevenue),
    thisWeekRevenue: round2(thisWeekRevenue),
    totalUnitsSold,
  };
}
