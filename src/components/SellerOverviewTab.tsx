import React from 'react';
import {
  AlertTriangle,
  ArrowUpLeft,
  BellRing,
  Boxes,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Settings,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  CustomerSubscriber,
  LanguageCode,
  OfferCampaign,
  Order,
  OrderStatus,
  Product,
} from '../types/store';
import { formatSAR } from '../utils/commerce';
import { computeSellerOverviewMetrics } from '../utils/sellerManagement';

export type SellerWorkspaceTab =
  | 'overview'
  | 'inventory'
  | 'orders'
  | 'analytics'
  | 'reviews'
  | 'customers'
  | 'payment'
  | 'support'
  | 'marketing'
  | 'settings'
  | 'gmail';

interface SellerOverviewTabProps {
  products: Product[];
  orders: Order[];
  customers: CustomerSubscriber[];
  offers: OfferCampaign[];
  language: LanguageCode;
  savingKey: string | null;
  onSelectTab: (tab: SellerWorkspaceTab) => void;
  onQuickUpdateOrderStatus: (orderNumber: string, status: OrderStatus) => Promise<void>;
  onQuickRestock: (productId: string, variantId: string, nextStock: number) => Promise<void>;
}

export const SellerOverviewTab: React.FC<SellerOverviewTabProps> = ({
  products,
  orders,
  customers,
  offers,
  language,
  savingKey,
  onSelectTab,
  onQuickUpdateOrderStatus,
  onQuickRestock,
}) => {
  const isEn = language === 'en';
  const metrics = computeSellerOverviewMetrics(products, orders, customers, offers);

  const pendingOrders = orders
    .filter((o) => o.status === OrderStatus.CONFIRMED || o.status === OrderStatus.PREPARING)
    .slice(0, 5);

  const urgentStock = metrics.lowStockItems.slice(0, 5);

  return (
    <div className="space-y-6" data-testid="seller-overview-tab">
      {/* Executive 4-KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>{isEn ? 'Total Revenue' : 'إجمالي الإيرادات'}</span>
            <DollarSign className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-2">
            {formatSAR(metrics.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn ? 'Today:' : 'مبيعات اليوم:'} {formatSAR(metrics.todayRevenue)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>{isEn ? 'Pending Fulfillment' : 'طلبات تحتاج تجهيز'}</span>
            <ClipboardList className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-2">
            {metrics.pendingFulfillmentCount}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn
              ? `${metrics.shippedCount} shipped · ${metrics.deliveredCount} delivered`
              : `${metrics.shippedCount} قيد الشحن · ${metrics.deliveredCount} مكتمل`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>{isEn ? 'Stock Alerts' : 'تنبيهات المخزون'}</span>
            <Boxes className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-2">
            {metrics.lowStockItems.length}
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn
              ? `${metrics.outOfStockCount} out of stock · ${metrics.totalProducts} products`
              : `${metrics.outOfStockCount} نافد · ${metrics.totalProducts} منتج`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#A8A29E]">
            <span>{isEn ? 'Store Rating & Customers' : 'التقييم والعملاء'}</span>
            <Star className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
          </div>
          <p className="text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums mt-2">
            <span dir="ltr" className="inline-block">
              {metrics.averageStoreRating} / 5
            </span>
          </p>
          <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-1 tabular-nums">
            {isEn
              ? `${metrics.totalCustomers} customers · ${metrics.activeOffersCount} active offers`
              : `${metrics.totalCustomers} عميل · ${metrics.activeOffersCount} عروض نشطة`}
          </p>
        </div>
      </div>

      {/* Actionable Queues: Orders Waiting + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Orders Queue */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Orders Awaiting Action' : 'طلبات تحتاج تجهيز وشحن'}
              </h3>
              <button
                type="button"
                onClick={() => onSelectTab('orders')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isEn ? 'View All' : 'كل الطلبات'}</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingOrders.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                  {isEn
                    ? 'All incoming orders have been shipped or delivered.'
                    : 'جميع الطلبات الحالية تم شحنها أو تسليمها.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                {pendingOrders.map((order) => {
                  const nextStatus =
                    order.status === OrderStatus.CONFIRMED
                      ? OrderStatus.PREPARING
                      : OrderStatus.SHIPPED;
                  const nextLabel =
                    order.status === OrderStatus.CONFIRMED
                      ? isEn
                        ? 'Mark Preparing'
                        : 'بدء التجهيز'
                      : isEn
                      ? 'Mark Shipped'
                      : 'تأكيد الشحن';
                  return (
                    <div
                      key={order.orderNumber}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                          #{order.orderNumber} · {order.customer.fullName}
                        </p>
                        <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                          {order.customer.city} · {formatSAR(order.total)} · {order.paymentLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingKey === order.orderNumber}
                        onClick={() => void onQuickUpdateOrderStatus(order.orderNumber, nextStatus)}
                        className="px-3 py-1.5 rounded-lg bg-[#9A6B2F] text-white text-xs font-medium hover:bg-[#825925] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {nextLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Low Stock Alert Queue */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Low & Empty Stock Items' : 'الأصناف القريبة من النفاد'}
              </h3>
              <button
                type="button"
                onClick={() => onSelectTab('inventory')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isEn ? 'Manage Catalog' : 'إدارة المنتجات'}</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {urgentStock.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                  {isEn
                    ? 'All product variants have healthy stock levels.'
                    : 'جميع المنتجات والخيارات متوفرة بكميات جيدة.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
                {urgentStock.map((item) => {
                  const key = `${item.productId}-${item.variantId}`;
                  return (
                    <div key={key} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                          {item.variantLabel} ·{' '}
                          <span
                            className={
                              item.stock === 0
                                ? 'text-red-600 dark:text-red-400 font-semibold'
                                : 'text-amber-700 dark:text-amber-400 font-semibold'
                            }
                          >
                            {item.stock === 0
                              ? isEn
                                ? 'Out of stock'
                                : 'نفد المخزون'
                              : isEn
                              ? `${item.stock} left`
                              : `متبقي ${item.stock}`}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingKey === key}
                        onClick={() => void onQuickRestock(item.productId, item.variantId, item.stock + 10)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5 text-[#9A6B2F]" />
                        <span>{isEn ? '+10 Restock' : 'تزويد +10 وإشعار'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Top Selling Products & Quick Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Top Performing Products' : 'الأصناف الأكثر مبيعاً'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('analytics')}
              className="text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:underline cursor-pointer"
            >
              {isEn ? 'Full Analytics' : 'التقارير التفصيلية'}
            </button>
          </div>

          {metrics.topProducts.length === 0 ? (
            <p className="text-xs text-[#78716C] dark:text-[#A8A29E] py-6 text-center">
              {isEn ? 'No completed sales data yet.' : 'ستظهر المنتجات الأكثر مبيعاً بمجرد تسجيل طلبات.'}
            </p>
          ) : (
            <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
              {metrics.topProducts.map((tp, idx) => (
                <div key={tp.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="font-mono text-[#78716C] dark:text-[#A8A29E] tabular-nums w-5">
                      0{idx + 1}
                    </span>
                    <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                      {tp.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="text-[#78716C] dark:text-[#A8A29E]">
                      {tp.units} {isEn ? 'sold' : 'قطعة'}
                    </span>
                    <span className="font-bold text-[#9A6B2F] dark:text-[#C99449]">
                      {formatSAR(tp.revenue)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            {isEn ? 'Store Control Shortcuts' : 'اختصارات إدارة التطبيق'}
          </h3>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('inventory')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
            >
              <span>{isEn ? 'Add or Edit Products & Prices' : 'إضافة منتج جديد أو تعديل الأسعار'}</span>
              <Boxes className="w-4 h-4 text-[#9A6B2F]" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
            >
              <span>{isEn ? 'Configure Shipping, Hero & Payments' : 'إعدادات الواجهة والشحن وطرق الدفع'}</span>
              <Settings className="w-4 h-4 text-[#9A6B2F]" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('customers')}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#E7E2D8] dark:border-[#342F2A] text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#9A6B2F] cursor-pointer"
            >
              <span>{isEn ? 'Customers & Promotional Campaigns' : 'قاعدة العملاء وإرسال العروض'}</span>
              <Users className="w-4 h-4 text-[#9A6B2F]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
