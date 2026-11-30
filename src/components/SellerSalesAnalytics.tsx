import React, { useMemo, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LanguageCode, Order } from '../types/store';
import { formatSAR } from '../utils/commerce';
import {
  buildDailySalesSeries,
  buildWeeklySalesSeries,
  calculateSalesKpis,
  SalesChartPoint,
} from '../utils/salesAnalytics';

interface SellerSalesAnalyticsProps {
  orders: Order[];
  language: LanguageCode;
  loadingOrders?: boolean;
  onRefreshOrders?: () => Promise<void>;
}

type AnalyticsPeriod = 'daily' | 'weekly';

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: SalesChartPoint }>;
  isEn: boolean;
}

const SalesChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, isEn }) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const point = payload[0].payload;
  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#1E1B18] px-3.5 py-2.5 shadow-lg text-xs space-y-1 min-w-[170px]"
    >
      <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5] border-b border-[#F2EFE9] dark:border-[#342F2A] pb-1">
        {point.fullLabel}
      </p>
      <div className="flex items-center justify-between gap-4 pt-0.5">
        <span className="text-[#78716C] dark:text-[#A8A29E]">
          {isEn ? 'Revenue' : 'المبيعات'}
        </span>
        <span className="font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
          {formatSAR(point.revenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#78716C] dark:text-[#A8A29E]">
          {isEn ? 'Orders' : 'الطلبات'}
        </span>
        <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
          {point.ordersCount}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-[#78716C] dark:text-[#A8A29E]">
          {isEn ? 'Items Sold' : 'القطع المباعة'}
        </span>
        <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
          {point.itemsCount}
        </span>
      </div>
    </div>
  );
};

export const SellerSalesAnalytics: React.FC<SellerSalesAnalyticsProps> = ({
  orders,
  language,
  loadingOrders = false,
  onRefreshOrders,
}) => {
  const [period, setPeriod] = useState<AnalyticsPeriod>('daily');
  const isEn = language === 'en';

  const kpis = useMemo(() => calculateSalesKpis(orders), [orders]);

  const chartData = useMemo(
    () =>
      period === 'daily'
        ? buildDailySalesSeries(orders, { days: 7, language })
        : buildWeeklySalesSeries(orders, { weeks: 6, language }),
    [orders, period, language]
  );

  const periodTotal = useMemo(
    () => chartData.reduce((sum, point) => sum + point.revenue, 0),
    [chartData]
  );

  const periodOrders = useMemo(
    () => chartData.reduce((sum, point) => sum + point.ordersCount, 0),
    [chartData]
  );

  return (
    <section
      aria-labelledby="seller-analytics-heading"
      className="space-y-4"
      data-testid="seller-sales-analytics"
    >
      {/* Controls & Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3
            id="seller-analytics-heading"
            className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]"
          >
            {isEn
              ? 'Cloudflare Daily & Weekly Sales Report'
              : 'تقرير المبيعات اليومية والأسبوعية (Cloudflare)'}
          </h3>
          <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
            {isEn
              ? 'Live revenue and order volume aggregated directly from stored Cloudflare orders'
              : 'إحصائيات الإيرادات والطلبات المحسوبة مباشرة من الطلبات المخزنة في Cloudflare'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={isEn ? 'Chart timeframe' : 'الفترة الزمنية للمبيعات'}
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2EFE9] dark:bg-[#141210]"
          >
            <button
              type="button"
              aria-pressed={period === 'daily'}
              onClick={() => setPeriod('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'daily'
                  ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                  : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
              }`}
            >
              {isEn ? 'Daily (7d)' : 'المبيعات اليومية'}
            </button>
            <button
              type="button"
              aria-pressed={period === 'weekly'}
              onClick={() => setPeriod('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === 'weekly'
                  ? 'bg-white dark:bg-[#2E2925] text-[#1C1917] dark:text-[#FAF8F5] shadow-sm'
                  : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
              }`}
            >
              {isEn ? 'Weekly (6w)' : 'المبيعات الأسبوعية'}
            </button>
          </div>

          {onRefreshOrders && (
            <button
              type="button"
              disabled={loadingOrders}
              onClick={() => void onRefreshOrders()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] hover:border-[#9A6B2F] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Sync Orders' : 'تحديث'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Row — Single Elevation Flat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
            {isEn ? 'Total Cloudflare Revenue' : 'إجمالي المبيعات المسجلة'}
          </p>
          <p className="text-xl font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums mt-1">
            {formatSAR(kpis.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn ? 'Today:' : 'مبيعات اليوم:'} {formatSAR(kpis.todayRevenue)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
            {isEn ? 'Stored Orders' : 'إجمالي الطلبات في Cloudflare'}
          </p>
          <p className="text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-1">
            {kpis.totalOrders}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn ? 'Units sold:' : 'القطع المباعة:'} {kpis.totalUnitsSold}
          </p>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
            {isEn ? 'Average Order Value' : 'متوسط قيمة الطلب'}
          </p>
          <p className="text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-1">
            {formatSAR(kpis.averageOrderValue)}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn ? 'This week:' : 'هذا الأسبوع:'} {formatSAR(kpis.thisWeekRevenue)}
          </p>
        </div>
      </div>

      {/* Recharts Visualization Surface */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
            <span className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {period === 'daily'
                ? isEn
                  ? 'Daily Revenue (Last 7 Days)'
                  : 'المبيعات اليومية — آخر 7 أيام'
                : isEn
                ? 'Weekly Revenue (Last 6 Weeks)'
                : 'المبيعات الأسبوعية — آخر 6 أسابيع'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-[#A8A29E] tabular-nums">
            <span>
              {isEn ? 'Period Total:' : 'إجمالي الفترة:'}{' '}
              <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                {formatSAR(periodTotal)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {periodOrders} {isEn ? 'orders' : 'طلب'}
            </span>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center gap-3 px-4">
            <BarChart3 className="w-8 h-8 text-[#9A6B2F]/60" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'No Cloudflare orders recorded yet' : 'لا توجد طلبات مسجلة في قاعدة البيانات بعد'}
              </p>
              <p className="text-xs text-[#78716C] dark:text-[#A8A29E] max-w-md">
                {isEn
                  ? 'Once customers complete checkout, daily and weekly revenue bars will populate automatically.'
                  : 'بمجرد إتمام أي طلب جديد من المتجر، سيظهر توزيع المبيعات اليومية والأسبوعية هنا تلقائياً.'}
              </p>
            </div>
            {onRefreshOrders && (
              <button
                type="button"
                onClick={() => void onRefreshOrders()}
                className="px-4 py-2 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
              >
                {isEn ? 'Reload from Cloudflare' : 'إعادة التحميل من Cloudflare'}
              </button>
            )}
          </div>
        ) : (
          <div dir="ltr" className="w-full h-[270px]" data-testid="recharts-sales-container">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(120, 113, 108, 0.18)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(120, 113, 108, 0.25)' }}
                  tick={{ fill: '#78716C', fontSize: 11 }}
                  interval={0}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={54}
                  tick={{ fill: '#78716C', fontSize: 11 }}
                  tickFormatter={(value: number) =>
                    value >= 1000 ? `${(value / 1000).toFixed(1)}k` : `${value}`
                  }
                />
                <Tooltip
                  cursor={{ fill: 'rgba(154, 107, 47, 0.08)' }}
                  content={<SalesChartTooltip isEn={isEn} />}
                />
                <Bar
                  dataKey="revenue"
                  name={isEn ? 'Revenue (SAR)' : 'المبيعات (ر.س)'}
                  fill="#9A6B2F"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};
