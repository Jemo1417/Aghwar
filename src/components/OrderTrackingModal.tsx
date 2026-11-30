import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  PackageCheck,
  Search,
  Send,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { Order, OrderStatus, WhatsAppNotificationLog } from '../types/store';
import { formatSAR } from '../utils/commerce';
import { formatDisplayWhatsAppPhone, WHATSAPP_STATUS_COPY } from '../utils/whatsappBusiness';

interface OrderTrackingModalProps {
  open: boolean;
  initialOrderNumber?: string;
  orders: Order[];
  onClose: () => void;
  onOrderUpdated: (order: Order) => void;
}

const TIMELINE_STEPS: Array<{
  status: OrderStatus;
  title: string;
  subtitle: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  {
    status: OrderStatus.CONFIRMED,
    title: 'تم تأكيد الطلب',
    subtitle: 'تم استلام الطلب واعتماد الدفع',
    Icon: CheckCircle2,
  },
  {
    status: OrderStatus.PREPARING,
    title: 'قيد التجهيز والتغليف',
    subtitle: 'فحص الجودة والتغليف بالعود الفاخر',
    Icon: Sparkles,
  },
  {
    status: OrderStatus.SHIPPED,
    title: 'تم الشحن',
    subtitle: 'الشحنة في طريقها عبر التوصيل المبرد',
    Icon: Truck,
  },
  {
    status: OrderStatus.DELIVERED,
    title: 'تم التسليم',
    subtitle: 'وصلت الشحنة للعميل بنجاح',
    Icon: PackageCheck,
  },
];

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({
  open,
  initialOrderNumber,
  orders,
  onClose,
  onOrderUpdated,
}) => {
  const [query, setQuery] = useState(initialOrderNumber || 'AGH-1042');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false);
  const [whatsappFeedback, setWhatsappFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const targetNum = initialOrderNumber || orders[0]?.orderNumber || 'AGH-1042';
    setQuery(targetNum);
    const localMatch = orders.find(
      (o) => o.orderNumber.toUpperCase() === targetNum.replace(/^#/, '').toUpperCase()
    );
    if (localMatch) {
      setActiveOrder(localMatch);
      setError(null);
    } else {
      lookupOrder(targetNum);
    }
  }, [open, initialOrderNumber, orders]);

  if (!open) return null;

  const lookupOrder = async (orderNumber: string) => {
    const clean = orderNumber.replace(/^#/, '').trim();
    if (!clean) return;
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        setError(data.error || 'لم يتم العثور على طلب بهذا الرقم.');
        setActiveOrder(null);
        return;
      }
      setActiveOrder(data.order);
    } catch {
      setError('تعذر الاتصال بخدمة تتبع الطلبات.');
    }
  };

  const handleAdvanceStatus = async () => {
    if (!activeOrder) return;
    setAdvancing(true);
    setWhatsappFeedback(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrder.orderNumber)}/status`, {
        method: 'PATCH',
      });
      const data = (await res.json()) as {
        order?: Order;
        whatsappAlert?: WhatsAppNotificationLog | null;
      };
      if (res.ok && data.order) {
        setActiveOrder(data.order);
        onOrderUpdated(data.order);
        if (data.whatsappAlert) {
          setWhatsappFeedback(
            data.whatsappAlert.deliveryStatus === 'sent'
              ? 'تم تحديث حالة الطلب وإرسال إشعار الشحن مباشرة عبر WhatsApp Business API.'
              : 'تم تحديث حالة الطلب وتجهيز رسالة تحديث الشحن عبر واتساب.'
          );
        }
      }
    } finally {
      setAdvancing(false);
    }
  };

  const handleSendWhatsAppUpdate = async () => {
    if (!activeOrder) return;
    setSendingWhatsApp(true);
    setWhatsappFeedback(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(activeOrder.orderNumber)}/whatsapp-notify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'status_update' }),
        }
      );
      const data = (await res.json()) as {
        order?: Order;
        whatsappAlert?: WhatsAppNotificationLog;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setWhatsappFeedback(data.error || 'تعذر إرسال تنبيه واتساب في الوقت الحالي.');
        return;
      }
      setActiveOrder(data.order);
      onOrderUpdated(data.order);
      setWhatsappFeedback(
        data.whatsappAlert?.deliveryStatus === 'sent'
          ? 'تم إرسال تحديث الطلب الفوري عبر WhatsApp Business API.'
          : 'تم تجهيز أحدث رسالة لتحديث حالة الشحن عبر واتساب.'
      );
    } catch {
      setWhatsappFeedback('تعذر الاتصال بخدمة إشعارات واتساب.');
    } finally {
      setSendingWhatsApp(false);
    }
  };

  const currentIndex = activeOrder
    ? TIMELINE_STEPS.findIndex((s) => s.status === activeOrder.status)
    : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tracking-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FAF8F5] dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] shadow-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between">
          <h2 id="tracking-title" className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            تتبع الطلب الفوري
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تتبع الطلب"
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupOrder(query);
            }}
            className="flex gap-2.5"
          >
            <label htmlFor="order-lookup-input" className="sr-only">
              أدخل رقم الطلب
            </label>
            <input
              id="order-lookup-input"
              type="text"
              dir="ltr"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="AGH-1042"
              className="flex-1 text-right font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-[#1C1917] dark:bg-[#9A6B2F] text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-[#2E2925] dark:hover:bg-[#825925] cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>تتبع</span>
            </button>
          </form>

          {orders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E] dark:text-[#D6D3D1]">
              <span>طلباتك الأخيرة:</span>
              {orders.slice(0, 4).map((o) => (
                <button
                  key={o.orderNumber}
                  type="button"
                  onClick={() => {
                    setQuery(o.orderNumber);
                    setActiveOrder(o);
                    setError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md border font-mono cursor-pointer ${
                    activeOrder?.orderNumber === o.orderNumber
                      ? 'border-[#9A6B2F] bg-white dark:bg-[#26221E] text-[#1C1917] dark:text-[#FAF8F5] font-semibold'
                      : 'border-[#E7E2D8] dark:border-[#342F2A] bg-[#F2EFE9] dark:bg-[#26221E]/60 text-[#57534E] dark:text-[#D6D3D1] hover:bg-white dark:hover:bg-[#26221E]'
                  }`}
                >
                  #{o.orderNumber}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 p-4 text-xs text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          {activeOrder && (
            <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F2EFE9] dark:border-[#342F2A]">
                <div>
                  <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">رقم الطلب</span>
                  <p className="font-mono text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    #{activeOrder.orderNumber}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">وسيلة الدفع</span>
                  <p className="text-sm font-medium text-[#1C1917] dark:text-[#FAF8F5]">{activeOrder.paymentLabel}</p>
                </div>
                <div>
                  <span className="text-xs text-[#78716C] dark:text-[#A8A29E]">الإجمالي</span>
                  <p className="text-sm font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
                    {formatSAR(activeOrder.total)}
                  </p>
                </div>
              </div>

              {/* 4-Stage Timeline */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {TIMELINE_STEPS.map((step, index) => {
                  const Icon = step.Icon;
                  const completed = index <= currentIndex;
                  return (
                    <div
                      key={step.status}
                      className={`rounded-xl p-3.5 border ${
                        completed
                          ? 'border-[#9A6B2F] bg-[#FAF8F5] dark:bg-[#1E1B18]'
                          : 'border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] opacity-55'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 mb-2 ${
                          completed ? 'text-[#9A6B2F] dark:text-[#C99449]' : 'text-[#A8A29E]'
                        }`}
                      />
                      <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">{step.title}</p>
                      <p className="text-[11px] text-[#57534E] dark:text-[#D6D3D1] mt-1">{step.subtitle}</p>
                    </div>
                  );
                })}
              </div>

              {activeOrder.status !== OrderStatus.DELIVERED && (
                <div className="pt-4 border-t border-[#F2EFE9] dark:border-[#342F2A] flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#57534E] dark:text-[#D6D3D1]">
                    تجربة التنبيه الفوري: انتقل للمرحلة التالية لإرسال إشعار لحظي وتحديث واتساب.
                  </p>
                  <button
                    type="button"
                    onClick={handleAdvanceStatus}
                    disabled={advancing}
                    className="px-4 py-2 rounded-lg bg-[#9A6B2F] text-white text-xs font-semibold hover:bg-[#825925] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {advancing ? 'جاري التحديث...' : 'تحديث مرحلة الشحن الآن'}
                  </button>
                </div>
              )}

              {/* WhatsApp Business Real-Time Shipping Alerts Section */}
              <div className="pt-4 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                    <div>
                      <h3 className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        تنبيهات واتساب الفورية للطلب
                      </h3>
                      <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                        رقم المستلم:{' '}
                        <span dir="ltr">
                          {activeOrder.whatsappLogs?.[0]
                            ? formatDisplayWhatsAppPhone(activeOrder.whatsappLogs[0].recipientPhone)
                            : activeOrder.customer.phone}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendWhatsAppUpdate}
                    disabled={sendingWhatsApp}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#15803D]/35 dark:border-[#4ADE80]/35 bg-[#15803D]/10 text-[#15803D] dark:text-[#4ADE80] text-xs font-semibold hover:bg-[#15803D]/15 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingWhatsApp ? 'جاري الإرسال...' : 'إرسال تحديث واتساب الآن'}</span>
                  </button>
                </div>

                {whatsappFeedback && (
                  <p className="text-xs text-[#15803D] dark:text-[#4ADE80] bg-[#15803D]/10 rounded-lg px-3 py-2">
                    {whatsappFeedback}
                  </p>
                )}

                {activeOrder.whatsappLogs && activeOrder.whatsappLogs.length > 0 ? (
                  <div className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A] rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#1E1B18]">
                    {activeOrder.whatsappLogs.slice(0, 4).map((log) => {
                      const stageCopy = WHATSAPP_STATUS_COPY[log.orderStatus];
                      const statusText =
                        log.deliveryStatus === 'sent'
                          ? 'تم الإرسال عبر Cloud API'
                          : log.deliveryStatus === 'failed'
                            ? 'تعذر الإرسال التلقائي'
                            : 'جاهز عبر واتساب';
                      return (
                        <div
                          key={log.id}
                          className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                {log.event === 'order_confirmed'
                                  ? 'تأكيد الطلب'
                                  : `تحديث شحن: ${stageCopy?.stageLabel || log.orderStatus}`}
                              </span>
                              <span className="text-[#78716C]" aria-hidden="true">·</span>
                              <span
                                className={`font-medium ${
                                  log.deliveryStatus === 'sent'
                                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                                    : log.deliveryStatus === 'failed'
                                      ? 'text-red-700 dark:text-red-400'
                                      : 'text-[#9A6B2F] dark:text-[#C99449]'
                                }`}
                              >
                                {statusText}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#78716C] dark:text-[#A8A29E] tabular-nums">
                              {new Date(log.sentAt).toLocaleTimeString('ar-SA', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              {log.messageId ? ` · ID: ${log.messageId.slice(0, 14)}` : ''}
                            </p>
                          </div>

                          <a
                            href={log.waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>فتح في واتساب</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#78716C] dark:text-[#A8A29E]">
                    لم يُسجَّل تنبيه واتساب لهذا الطلب بعد — اضغط «إرسال تحديث واتساب الآن» لتفعيل التنبيه الفوري.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
