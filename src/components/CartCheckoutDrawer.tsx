import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { SAUDI_CITIES } from '../data/products';
import { getCloudflareAuthHeaders } from '../services/cloudflareStore';
import {
  CardDetails,
  CartItem,
  CustomerInfo,
  Order,
  PaymentMethodId,
  StoreSettings,
} from '../types/store';
import {
  calculateCartSummary,
  calculateTamaraInstallments,
  COD_SURCHARGE_FEE,
  FREE_SHIPPING_THRESHOLD,
  formatSAR,
  validateCardInput,
  validateSaudiPhone,
} from '../utils/commerce';
import { formatDisplayWhatsAppPhone } from '../utils/whatsappBusiness';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  savedProfile: { displayName: string; phone: string; city: string; address: string };
  authUserEmail?: string | null;
  storeSettings?: StoreSettings;
  onClose: () => void;
  onOpenProfile?: () => void;
  onUpdateQuantity: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onOrderCreated: (order: Order, updatedProducts?: import('../types/store').Product[]) => void;
  onOpenTracking: (orderNumber: string) => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirmation';

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethodId;
  title: string;
  subtitle: string;
}> = [
  { id: PaymentMethodId.MADA, title: 'مدى (Mada)', subtitle: 'بطاقة الصراف السعودية' },
  { id: PaymentMethodId.APPLE_PAY, title: 'Apple Pay', subtitle: 'دفع سريع وآمن' },
  { id: PaymentMethodId.STC_PAY, title: 'STC Pay', subtitle: 'محفظة رقم الجوال' },
  { id: PaymentMethodId.TAMARA, title: 'تمارا — 4 دفعات', subtitle: 'بدون فوائد أو رسوم' },
  { id: PaymentMethodId.CREDIT_CARD, title: 'Visa / Mastercard', subtitle: 'بطاقة ائتمانية' },
  { id: PaymentMethodId.BANK_TRANSFER, title: 'التحويل البنكي المباشر', subtitle: 'الراجحي / الآيبان الرسمي' },
  { id: PaymentMethodId.COD, title: 'الدفع عند الاستلام', subtitle: 'رسوم خدمة 15 ر.س' },
];

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  items,
  savedProfile,
  authUserEmail,
  storeSettings,
  onClose,
  onOpenProfile,
  onUpdateQuantity,
  onRemoveItem,
  onOrderCreated,
  onOpenTracking,
}) => {
  const availablePaymentOptions = useMemo(() => {
    const enabledSet = storeSettings?.enabledPaymentMethods?.length
      ? new Set(storeSettings.enabledPaymentMethods)
      : null;
    const codFee = storeSettings?.codSurchargeFee ?? COD_SURCHARGE_FEE;
    return PAYMENT_OPTIONS.filter((opt) => !enabledSet || enabledSet.has(opt.id)).map((opt) =>
      opt.id === PaymentMethodId.COD
        ? { ...opt, subtitle: codFee > 0 ? `رسوم خدمة ${codFee} ر.س` : 'مجاناً بدون رسوم' }
        : opt
    );
  }, [storeSettings]);

  const [step, setStep] = useState<DrawerStep>('cart');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(PaymentMethodId.MADA);
  const [customer, setCustomer] = useState<CustomerInfo>({
    fullName: savedProfile.displayName || '',
    phone: savedProfile.phone || '',
    city: savedProfile.city || 'الرياض',
    address: savedProfile.address || '',
    notes: '',
  });
  const [card, setCard] = useState<CardDetails>({
    cardNumber: '',
    expiry: '',
    cvv: '',
    holderName: '',
  });
  const [stcPhone, setStcPhone] = useState('');
  const [stcOtpSent, setStcOtpSent] = useState(false);
  const [stcOtp, setStcOtp] = useState('');
  const [applePayAuthorized, setApplePayAuthorized] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [copiedIban, setCopiedIban] = useState(false);

  React.useEffect(() => {
    if (open) {
      setCustomer((prev) => ({
        ...prev,
        fullName: prev.fullName || savedProfile.displayName || '',
        phone: prev.phone || savedProfile.phone || '',
        city: prev.city || savedProfile.city || 'الرياض',
        address: prev.address || savedProfile.address || '',
      }));
    }
  }, [open, savedProfile]);

  React.useEffect(() => {
    if (
      availablePaymentOptions.length > 0 &&
      !availablePaymentOptions.some((opt) => opt.id === paymentMethod)
    ) {
      setPaymentMethod(availablePaymentOptions[0].id);
    }
  }, [availablePaymentOptions, paymentMethod]);

  const freeShippingThreshold = storeSettings?.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD;
  const isStorePaused = storeSettings?.storeOpen === false;

  const summary = useMemo(
    () =>
      calculateCartSummary(items, paymentMethod, {
        freeShippingThreshold: storeSettings?.freeShippingThreshold,
        standardShippingFee: storeSettings?.standardShippingFee,
        codSurchargeFee: storeSettings?.codSurchargeFee,
      }),
    [items, paymentMethod, storeSettings]
  );

  const tamaraPlan = useMemo(
    () => calculateTamaraInstallments(summary.total, 4),
    [summary.total]
  );

  if (!open) return null;

  const freeShippingProgress =
    summary.remainingForFreeShipping === 0 && summary.subtotal > 0
      ? 100
      : Math.min(99, Math.round((summary.subtotal / Math.max(1, freeShippingThreshold + 1)) * 100));

  const handleFillDemoCard = () => {
    setCard({
      cardNumber:
        paymentMethod === PaymentMethodId.MADA
          ? '4407 0000 0000 0001'
          : '4111 1111 1111 1111',
      expiry: '12/29',
      cvv: '789',
      holderName: customer.fullName.trim() || 'فهد العتيبي',
    });
    setFormError(null);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isStorePaused) {
      setFormError(
        storeSettings?.maintenanceMessage ||
          'المتجر في وضع التحديث المؤقت حالياً، لا يمكن إتمام طلبات جديدة في هذه اللحظة.'
      );
      return;
    }

    if (customer.fullName.trim().length < 3) {
      setFormError('يرجى إدخال الاسم الكامل للمستلم.');
      return;
    }
    if (!validateSaudiPhone(customer.phone)) {
      setFormError('يرجى إدخال رقم جوال سعودي صحيح يبدأ بـ 05 (مثال: 0551234567).');
      return;
    }
    if (customer.address.trim().length < 5) {
      setFormError('يرجى إدخال تفاصيل العنوان والحي للتوصيل.');
      return;
    }

    if (
      paymentMethod === PaymentMethodId.MADA ||
      paymentMethod === PaymentMethodId.CREDIT_CARD
    ) {
      const cardValidation = validateCardInput(card);
      if (!cardValidation.valid) {
        setFormError(cardValidation.error || 'بيانات البطاقة غير مكتملة.');
        return;
      }
    }

    if (paymentMethod === PaymentMethodId.STC_PAY) {
      if (!validateSaudiPhone(stcPhone || customer.phone)) {
        setFormError('يرجى إدخال رقم جوال STC Pay صحيح.');
        return;
      }
      if (!stcOtpSent || stcOtp.trim().length < 4) {
        setFormError('يرجى إرسال وإدخال رمز التحقق المكون من 4 أرقام لتأكيد STC Pay.');
        return;
      }
    }

    if (paymentMethod === PaymentMethodId.APPLE_PAY && !applePayAuthorized) {
      setFormError('يرجى تأكيد التفويض عبر زر Apple Pay قبل إرسال الطلب.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          items,
          customer,
          paymentMethod,
          whatsappOptIn,
        }),
      });

      const data = (await response.json()) as {
        order?: Order;
        products?: import('../types/store').Product[];
        error?: string;
      };
      if (!response.ok || !data.order) {
        setFormError(data.error || 'تعذر إتمام الطلب، يرجى المحاولة مرة أخرى.');
        return;
      }

      setConfirmedOrder(data.order);
      onOrderCreated(data.order, data.products);
      setStep('confirmation');
    } catch {
      setFormError('حدث خطأ في الاتصال بالخادم، يرجى التحقق من الشبكة.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    if (step === 'confirmation') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" role="dialog" aria-modal="true" aria-label="سلة التسوق والدفع">
      <div className="w-full max-w-xl bg-[#FAF8F5] dark:bg-[#1E1B18] text-[#1C1917] dark:text-[#FAF8F5] h-full flex flex-col shadow-2xl border-r border-[#E7E2D8] dark:border-[#342F2A]">
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-white dark:bg-[#26221E] border-b border-[#E7E2D8] dark:border-[#342F2A] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setStep('cart');
                }}
                aria-label="العودة إلى السلة"
                className="p-1.5 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {step === 'cart' && `سلة التسوق (${summary.itemCount})`}
              {step === 'checkout' && 'إتمام الطلب والدفع الإلكتروني'}
              {step === 'confirmation' && 'تم تأكيد طلبك بنجاح'}
            </h2>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق السلة"
            className="p-2 rounded-lg text-[#57534E] dark:text-[#D6D3D1] hover:bg-[#F2EFE9] dark:hover:bg-[#342F2A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 pb-8">
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-12 h-12 text-[#A8A29E] mb-4" />
                  <p className="text-base font-semibold text-[#1C1917] dark:text-[#FAF8F5]">سلة التسوق فارغة حالياً</p>
                  <p className="text-sm text-[#57534E] dark:text-[#D6D3D1] mt-1 max-w-xs">
                    تصفح مختارات دهن العود المعتق وخشب العود الطبيعي وأضف ما يناسبك.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="mt-6 px-5 py-2.5 bg-[#1C1917] dark:bg-[#9A6B2F] text-white text-sm font-medium rounded-lg hover:bg-[#2E2925] dark:hover:bg-[#825925] cursor-pointer"
                  >
                    العودة للمتجر
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Free Shipping Progress */}
                  <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-4">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#FAF8F5]">
                        <Truck className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                        {summary.remainingForFreeShipping > 0
                          ? `أضف منتجات بقيمة ${formatSAR(summary.remainingForFreeShipping)} للحصول على شحن مجاني`
                          : 'تهانينا! طلبك مؤهل للشحن المبرد المجاني'}
                      </span>
                      <span className="tabular-nums text-[#78716C] dark:text-[#A8A29E]">{freeShippingProgress}%</span>
                    </div>
                    <div className="h-1.5 bg-[#F2EFE9] dark:bg-[#342F2A] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#9A6B2F] transition-all duration-300"
                        style={{ width: `${freeShippingProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Line Items */}
                  <ul className="space-y-4">
                    {items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantId}`}
                        className="flex gap-4 bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-3.5"
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-lg object-cover bg-[#F2EFE9] dark:bg-[#342F2A] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                              {item.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.productId, item.variantId)}
                              aria-label={`حذف ${item.name}`}
                              className="p-1 text-[#78716C] dark:text-[#A8A29E] hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-[#78716C] dark:text-[#A8A29E] mt-0.5">{item.variantLabel}</p>

                          <div className="mt-3 flex items-center justify-between gap-3">
                            <div className="inline-flex items-center border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg bg-[#FAF8F5] dark:bg-[#1E1B18]">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQuantity(item.productId, item.variantId, -1)
                                }
                                aria-label={`إنقاص كمية ${item.name}`}
                                className="p-1.5 hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-3 text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateQuantity(item.productId, item.variantId, 1)
                                }
                                aria-label={`زيادة كمية ${item.name}`}
                                className="p-1.5 hover:bg-[#E7E2D8]/50 dark:hover:bg-[#342F2A] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <span className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                              {formatSAR(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-6">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-xs font-medium text-red-800 dark:text-red-200"
                >
                  {formError}
                </div>
              )}

              {authUserEmail ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                  <span>سيتم حفظ هذا الطلب تلقائياً في قاعدة بيانات Cloudflare لحسابك ({authUserEmail}).</span>
                </div>
              ) : (
                onOpenProfile && (
                  <div className="rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] px-4 py-2.5 text-xs text-[#57534E] dark:text-[#D6D3D1] flex items-center justify-between gap-2">
                    <span>سجّل دخولك لحفظ طلباتك في قاعدة بيانات Cloudflare واستلام العروض الحصرية.</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProfile();
                      }}
                      className="text-[#9A6B2F] dark:text-[#C99449] font-semibold hover:underline shrink-0 cursor-pointer"
                    >
                      تسجيل الدخول
                    </button>
                  </div>
                )
              )}

              {/* Customer Delivery Information */}
              <fieldset className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
                <legend className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] px-1">بيانات المستلم والشحن</legend>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="customer-name" className="block text-xs font-medium text-[#44403C] dark:text-[#D6D3D1] mb-1">
                      الاسم الكامل
                    </label>
                    <input
                      id="customer-name"
                      type="text"
                      required
                      value={customer.fullName}
                      onChange={(e) => setCustomer({ ...customer, fullName: e.target.value })}
                      placeholder="مثال: محمد العتيبي"
                      className="w-full bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                    />
                  </div>

                  <div>
                    <label htmlFor="customer-phone" className="block text-xs font-medium text-[#44403C] dark:text-[#D6D3D1] mb-1">
                      رقم الجوال السعودي
                    </label>
                    <input
                      id="customer-phone"
                      type="tel"
                      dir="ltr"
                      required
                      value={customer.phone}
                      onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                      placeholder="0551234567"
                      className="w-full text-right bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="customer-city" className="block text-xs font-medium text-[#44403C] dark:text-[#D6D3D1] mb-1">
                      المدينة
                    </label>
                    <select
                      id="customer-city"
                      value={customer.city}
                      onChange={(e) => setCustomer({ ...customer, city: e.target.value })}
                      className="w-full border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                    >
                      {SAUDI_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="customer-address" className="block text-xs font-medium text-[#44403C] dark:text-[#D6D3D1] mb-1">
                      الحي والشارع
                    </label>
                    <input
                      id="customer-address"
                      type="text"
                      required
                      value={customer.address}
                      onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                      placeholder="حي النرجس، شارع ريحانة بنت زيد"
                      className="w-full bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                    />
                  </div>
                </div>

                <label
                  htmlFor="checkout-whatsapp-optin"
                  className="flex items-start gap-3 rounded-xl border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#1E1B18] p-3.5 cursor-pointer"
                >
                  <input
                    id="checkout-whatsapp-optin"
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(e) => setWhatsappOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D6D3D1] accent-[#9A6B2F] cursor-pointer shrink-0"
                  />
                  <span className="space-y-0.5">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      <MessageCircle className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                      <span>تفعيل إشعارات واتساب الفورية لتأكيد الطلب وتحديثات الشحن</span>
                    </span>
                    <span className="block text-[11px] text-[#57534E] dark:text-[#A8A29E] leading-relaxed">
                      تصلك رسالة تأكيد الطلب وتنبيهات التجهيز والتوصيل مباشرة على رقم جوالك عبر WhatsApp Business.
                    </span>
                  </span>
                </label>
              </fieldset>

              {/* Multi-Method Electronic Payment Selector */}
              <fieldset className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl p-5 space-y-4">
                <legend className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] px-1">
                  اختر وسيلة الدفع الإلكتروني
                </legend>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {availablePaymentOptions.map((option) => {
                    const active = paymentMethod === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(option.id);
                          setFormError(null);
                        }}
                        className={`text-right p-3 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#9A6B2F] bg-[#FAF8F5] dark:bg-[#1E1B18]'
                            : 'border-[#E7E2D8] dark:border-[#342F2A] bg-white dark:bg-[#26221E] hover:border-[#A8A29E] dark:hover:border-[#57534E]'
                        }`}
                      >
                        <span className="block text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          {option.title}
                        </span>
                        <span className="block text-[11px] text-[#78716C] dark:text-[#A8A29E] mt-0.5">
                          {option.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Method-Specific Interactive Payment Panel */}
                {(paymentMethod === PaymentMethodId.MADA ||
                  paymentMethod === PaymentMethodId.CREDIT_CARD) && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C1917] dark:text-[#FAF8F5]">
                        <CreditCard className="w-4 h-4 text-[#9A6B2F] dark:text-[#C99449]" />
                        {paymentMethod === PaymentMethodId.MADA
                          ? 'بيانات بطاقة مدى'
                          : 'بيانات البطاقة الائتمانية'}
                      </span>
                      <button
                        type="button"
                        onClick={handleFillDemoCard}
                        className="text-xs text-[#9A6B2F] dark:text-[#C99449] hover:underline cursor-pointer"
                      >
                        تعبئة بطاقة اختبار صالحة
                      </button>
                    </div>

                    <div>
                      <label htmlFor="card-number" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                        رقم البطاقة
                      </label>
                      <input
                        id="card-number"
                        type="text"
                        dir="ltr"
                        value={card.cardNumber}
                        onChange={(e) => setCard({ ...card, cardNumber: e.target.value })}
                        placeholder="4407 0000 0000 0001"
                        className="w-full text-right font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-1">
                        <label htmlFor="card-expiry" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                          الانتهاء
                        </label>
                        <input
                          id="card-expiry"
                          type="text"
                          dir="ltr"
                          value={card.expiry}
                          onChange={(e) => setCard({ ...card, expiry: e.target.value })}
                          placeholder="12/29"
                          className="w-full text-center font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-2 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                        />
                      </div>
                      <div className="col-span-1">
                        <label htmlFor="card-cvv" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                          CVV
                        </label>
                        <input
                          id="card-cvv"
                          type="password"
                          dir="ltr"
                          maxLength={4}
                          value={card.cvv}
                          onChange={(e) => setCard({ ...card, cvv: e.target.value })}
                          placeholder="123"
                          className="w-full text-center font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-2 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                        />
                      </div>
                      <div className="col-span-1">
                        <label htmlFor="card-holder" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                          حامل البطاقة
                        </label>
                        <input
                          id="card-holder"
                          type="text"
                          value={card.holderName}
                          onChange={(e) => setCard({ ...card, holderName: e.target.value })}
                          placeholder="الاسم"
                          className="w-full bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9A6B2F]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === PaymentMethodId.APPLE_PAY && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-3">
                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1]">
                      ادفع بضغطة واحدة عبر محفظة Apple Pay على iPhone أو Safari.
                    </p>
                    <button
                      type="button"
                      onClick={() => setApplePayAuthorized(true)}
                      className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                        applePayAuthorized
                          ? 'bg-emerald-800 text-white'
                          : 'bg-[#1C1917] dark:bg-[#141210] border border-[#342F2A] text-white hover:bg-black'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>
                        {applePayAuthorized
                          ? `تم التفويض عبر Apple Pay (${formatSAR(summary.total)})`
                          : `تفويض الدفع عبر Apple Pay (${formatSAR(summary.total)})`}
                      </span>
                    </button>
                  </div>
                )}

                {paymentMethod === PaymentMethodId.STC_PAY && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-3">
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label htmlFor="stc-phone" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                          رقم جوال STC Pay
                        </label>
                        <input
                          id="stc-phone"
                          type="tel"
                          dir="ltr"
                          value={stcPhone || customer.phone}
                          onChange={(e) => setStcPhone(e.target.value)}
                          placeholder="0551234567"
                          className="w-full text-right bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStcOtpSent(true);
                          setStcOtp('4829');
                        }}
                        className="self-end px-3.5 py-2 rounded-lg bg-[#1C1917] dark:bg-[#9A6B2F] text-white text-xs font-medium hover:bg-[#2E2925] dark:hover:bg-[#825925] cursor-pointer whitespace-nowrap"
                      >
                        إرسال رمز OTP
                      </button>
                    </div>
                    {stcOtpSent && (
                      <div>
                        <label htmlFor="stc-otp" className="block text-xs text-[#57534E] dark:text-[#D6D3D1] mb-1">
                          رمز التحقق المرسل لـ STC Pay (رمز تجريبي: 4829)
                        </label>
                        <input
                          id="stc-otp"
                          type="text"
                          dir="ltr"
                          value={stcOtp}
                          onChange={(e) => setStcOtp(e.target.value)}
                          className="w-36 text-center font-mono bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#FAF8F5] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-3 py-2 text-sm tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === PaymentMethodId.TAMARA && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A]">
                    <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] mb-2.5">
                      خطة التقسيط عبر تمارا — 4 دفعات شهرية بدون فوائد:
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {tamaraPlan.amounts.map((amount, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] p-2.5 text-center"
                        >
                          <span className="block text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                            {tamaraPlan.scheduleLabels[idx]}
                          </span>
                          <span className="block text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] mt-1 tabular-nums">
                            {formatSAR(amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {paymentMethod === PaymentMethodId.BANK_TRANSFER && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] space-y-3">
                    <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#1E1B18] border border-[#E7E2D8] dark:border-[#342F2A] p-3.5 space-y-2 text-xs">
                      <div className="flex justify-between items-center font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        <span>{storeSettings?.bankName || 'مصرف الراجحي'}</span>
                        <span className="text-[#9A6B2F]">{storeSettings?.bankBeneficiary || 'مؤسسة أغوار العود'}</span>
                      </div>
                      <div className="flex items-center justify-between font-mono bg-white dark:bg-[#141210] p-2 rounded border border-[#E7E2D8] dark:border-[#342F2A]">
                        <span className="text-xs text-[#1C1917] dark:text-[#FAF8F5]">{storeSettings?.bankIban || 'SA0380000000608010192929'}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(storeSettings?.bankIban || 'SA0380000000608010192929');
                            setCopiedIban(true);
                            window.setTimeout(() => setCopiedIban(false), 2500);
                          }}
                          className="px-2.5 py-1 bg-[#9A6B2F] text-white rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {copiedIban ? 'تم النسخ' : 'نسخ الآيبان'}
                        </button>
                      </div>
                      <p className="text-[#57534E] dark:text-[#D6D3D1]">
                        {storeSettings?.bankInstructions || 'يرجى تحويل المبلغ المذكور وإتمام الطلب، وسيتم تأكيد التحويل خلال دقائق.'}
                      </p>
                    </div>
                  </div>
                )}

                {paymentMethod === PaymentMethodId.COD && (
                  <div className="pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A] text-xs text-[#57534E] dark:text-[#D6D3D1]">
                    يتم الدفع نقداً أو عبر جهاز الشبكة لدى مندوب التوصيل عند الاستلام، وتُضاف رسوم خدمة تحصيل بقيمة{' '}
                    {storeSettings?.codSurchargeFee ?? COD_SURCHARGE_FEE} ر.س.
                  </div>
                )}
              </fieldset>
            </form>
          )}

          {step === 'confirmation' && confirmedOrder && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-6 text-center">
                <CheckCircle2 className="w-12 h-12 text-[#9A6B2F] dark:text-[#C99449] mx-auto mb-3" />
                <p className="text-xs font-medium text-[#9A6B2F] dark:text-[#C99449]">تم استلام طلبك وتفعيله في النظام</p>
                <h3 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] mt-1">
                  رقم الطلب #{confirmedOrder.orderNumber}
                </h3>
                <p className="text-sm text-[#57534E] dark:text-[#D6D3D1] mt-2">
                  ستصلك تنبيهات لحظية هنا وفي إشعارات المتصفح فور انتقال طلبك لمرحلة التجهيز والشحن.
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#78716C] dark:text-[#A8A29E]">العميل:</span>
                  <span className="font-medium text-[#1C1917] dark:text-[#FAF8F5]">{confirmedOrder.customer.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#78716C] dark:text-[#A8A29E]">العنوان:</span>
                  <span className="font-medium text-[#1C1917] dark:text-[#FAF8F5]">
                    {confirmedOrder.customer.city} · {confirmedOrder.customer.address}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#78716C] dark:text-[#A8A29E]">وسيلة الدفع:</span>
                  <span className="font-medium text-[#1C1917] dark:text-[#FAF8F5]">{confirmedOrder.paymentLabel}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#F2EFE9] dark:border-[#342F2A]">
                  <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">الإجمالي المدفوع:</span>
                  <span className="font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
                    {formatSAR(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              {confirmedOrder.whatsappOptIn !== false && confirmedOrder.whatsappLogs?.[0] && (() => {
                const latestWa = confirmedOrder.whatsappLogs[0];
                const isCloudSent = latestWa.deliveryStatus === 'sent';
                const isFailed = latestWa.deliveryStatus === 'failed';
                return (
                  <div className="rounded-xl bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                        <h4 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          تأكيد الطلب عبر واتساب
                        </h4>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          isCloudSent
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : isFailed
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-[#9A6B2F] dark:text-[#C99449]'
                        }`}
                      >
                        {isCloudSent
                          ? 'تم الإرسال عبر WhatsApp API'
                          : isFailed
                            ? 'تعذر الإرسال التلقائي'
                            : 'جاهز عبر واتساب'}
                      </span>
                    </div>

                    <p className="text-xs text-[#57534E] dark:text-[#D6D3D1]">
                      رقم المستلم:{' '}
                      <span dir="ltr" className="font-mono font-semibold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                        {formatDisplayWhatsAppPhone(latestWa.recipientPhone)}
                      </span>
                    </p>

                    <div className="rounded-lg bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] p-3 text-xs text-[#44403C] dark:text-[#D6D3D1] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
                      {latestWa.messagePreview}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                        ستصلك تحديثات التجهيز والشحن تلقائياً عند كل مرحلة.
                      </span>
                      <a
                        href={latestWa.waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        <span>فتح الرسالة في واتساب</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => {
                  const num = confirmedOrder.orderNumber;
                  resetAndClose();
                  onOpenTracking(num);
                }}
                className="w-full py-3 rounded-xl bg-[#1C1917] dark:bg-[#9A6B2F] text-white text-sm font-semibold hover:bg-[#2E2925] dark:hover:bg-[#825925] cursor-pointer"
              >
                متابعة تتبع الطلب #{confirmedOrder.orderNumber}
              </button>

              {!authUserEmail && onOpenProfile && (
                <button
                  type="button"
                  onClick={() => {
                    resetAndClose();
                    onOpenProfile();
                  }}
                  className="w-full py-2.5 rounded-xl border border-[#9A6B2F]/40 text-xs font-semibold text-[#9A6B2F] dark:text-[#C99449] hover:bg-[#9A6B2F]/10 cursor-pointer"
                >
                  سجّل دخولك الآن لحفظ الطلب في حسابك واستلام العروض الخاصة
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sticky Totals Footer for Cart & Checkout */}
        {step !== 'confirmation' && items.length > 0 && (
          <div className="p-6 bg-white dark:bg-[#26221E] border-t border-[#E7E2D8] dark:border-[#342F2A] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#57534E] dark:text-[#D6D3D1]">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums">{formatSAR(summary.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E] dark:text-[#D6D3D1]">
                <span>الشحن المبرد</span>
                <span className="tabular-nums">
                  {summary.shippingFee === 0 ? 'مجاني' : formatSAR(summary.shippingFee)}
                </span>
              </div>
              {summary.codFee > 0 && (
                <div className="flex justify-between text-[#57534E] dark:text-[#D6D3D1]">
                  <span>رسوم الدفع عند الاستلام</span>
                  <span className="tabular-nums">{formatSAR(summary.codFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-[#1C1917] dark:text-[#FAF8F5] pt-2 border-t border-[#F2EFE9] dark:border-[#342F2A]">
                <span>الإجمالي (شامل الضريبة)</span>
                <span className="tabular-nums">{formatSAR(summary.total)}</span>
              </div>
            </div>

            {isStorePaused && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 text-center">
                {storeSettings?.maintenanceMessage ||
                  'المتجر في وضع التحديث المؤقت حالياً — تم إيقاف استقبال الطلبات مؤقتاً.'}
              </div>
            )}

            {step === 'cart' ? (
              <button
                type="button"
                disabled={isStorePaused}
                onClick={() => setStep('checkout')}
                className="w-full py-3.5 rounded-xl bg-[#9A6B2F] text-white text-sm font-semibold hover:bg-[#825925] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                متابعة لإتمام الطلب والدفع
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || isStorePaused}
                className="w-full py-3.5 rounded-xl bg-[#9A6B2F] text-white text-sm font-semibold hover:bg-[#825925] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'جاري تأكيد الدفع والطلب...'
                    : `تأكيد ودفع ${formatSAR(summary.total)}`}
                </span>
              </button>
            )}

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#78716C] dark:text-[#A8A29E]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9A6B2F] dark:text-[#C99449]" />
              <span>دفع مشفر ومعتمد متوافق مع معايير الأمان السعودية</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
