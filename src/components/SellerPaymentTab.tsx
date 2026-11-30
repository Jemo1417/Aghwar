import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Globe,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
} from 'lucide-react';
import {
  Order,
  PaymentMethodId,
  StoreSettings,
  LanguageCode,
} from '../types/store';
import { formatSAR } from '../utils/commerce';
import { ALL_PAYMENT_METHODS } from '../utils/sellerManagement';

interface SellerPaymentTabProps {
  storeSettings: StoreSettings;
  orders: Order[];
  language: LanguageCode;
  onStoreSettingsUpdated: (settings: StoreSettings) => void;
  onOrderPaymentUpdated: (orderNumber: string, paymentStatus: 'paid' | 'pending_transfer' | 'cod_pending' | 'refunded' | 'failed', paymentReference?: string) => Promise<void>;
}

const PAYMENT_LABELS_MAP: Record<PaymentMethodId, { ar: string; en: string }> = {
  [PaymentMethodId.MADA]: { ar: 'بطاقة مدى (Mada)', en: 'Mada Card' },
  [PaymentMethodId.APPLE_PAY]: { ar: 'Apple Pay', en: 'Apple Pay' },
  [PaymentMethodId.STC_PAY]: { ar: 'STC Pay', en: 'STC Pay' },
  [PaymentMethodId.TAMARA]: { ar: 'تمارا — 4 دفعات', en: 'Tamara Installments' },
  [PaymentMethodId.CREDIT_CARD]: { ar: 'Visa / Mastercard', en: 'Credit Card' },
  [PaymentMethodId.BANK_TRANSFER]: { ar: 'التحويل البنكي المباشر (IBAN)', en: 'Direct Bank Transfer' },
  [PaymentMethodId.COD]: { ar: 'الدفع عند الاستلام', en: 'Cash on Delivery' },
};

export const SellerPaymentTab: React.FC<SellerPaymentTabProps> = ({
  storeSettings,
  orders,
  language,
  onStoreSettingsUpdated,
  onOrderPaymentUpdated,
}) => {
  const isEn = language === 'en';
  const [draft, setDraft] = useState<StoreSettings>({ ...storeSettings });
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Password change state
  const [newPasscode, setNewPasscode] = useState('');
  const [passcodeMsg, setPasscodeMsg] = useState<string | null>(null);

  // Orders ledger state
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [updatingNum, setUpdatingNum] = useState<string | null>(null);

  React.useEffect(() => {
    setDraft({ ...storeSettings });
  }, [storeSettings]);

  const togglePaymentMethod = (method: PaymentMethodId) => {
    setDraft((prev) => {
      const exists = prev.enabledPaymentMethods.includes(method);
      const nextMethods = exists
        ? prev.enabledPaymentMethods.filter((m) => m !== method)
        : [...prev.enabledPaymentMethods, method];
      return { ...prev, enabledPaymentMethods: nextMethods.length > 0 ? nextMethods : [method] };
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/seller/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حفظ إعدادات الدفع.');
      onStoreSettingsUpdated(data.settings);
      setSaveFeedback(isEn ? 'Payment settings saved successfully.' : 'تم حفظ إعدادات وبوابات الدفع بنجاح وتطبيقها فوراً.');
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'حدث خطأ أثناء الحفظ.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasscode.trim().length < 4) {
      setPasscodeMsg('يرجى إدخال كلمة مرور مكونة من 4 أحرف أو أرقام على الأقل.');
      return;
    }
    try {
      const updated = { ...draft, sellerPasscodeHash: newPasscode.trim() };
      const res = await fetch('/api/seller/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDraft(data.settings);
      onStoreSettingsUpdated(data.settings);
      setNewPasscode('');
      setPasscodeMsg(isEn ? 'Seller passcode updated!' : 'تم تحديث كلمة دخول البائع بنجاح.');
    } catch {
      setPasscodeMsg('تعذر تحديث كلمة المرور.');
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.includes(q) ||
        (o.paymentReference && o.paymentReference.toLowerCase().includes(q));
      
      const pStatus = o.paymentStatus || (o.paymentMethod === PaymentMethodId.BANK_TRANSFER ? 'pending_transfer' : 'paid');
      const matchesStatus = statusFilter === 'all' || pStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, orderSearch, statusFilter]);

  const financialStats = useMemo(() => {
    let totalCollected = 0;
    let pendingTransfersSum = 0;
    let refundedCount = 0;
    let vatSum = 0;

    for (const o of orders) {
      const pStatus = o.paymentStatus || (o.paymentMethod === PaymentMethodId.BANK_TRANSFER ? 'pending_transfer' : 'paid');
      if (pStatus === 'paid') {
        totalCollected += Number(o.total) || 0;
      } else if (pStatus === 'pending_transfer') {
        pendingTransfersSum += Number(o.total) || 0;
      } else if (pStatus === 'refunded') {
        refundedCount += 1;
      }
      vatSum += Number(o.vatIncluded) || 0;
    }

    return { totalCollected, pendingTransfersSum, refundedCount, vatSum };
  }, [orders]);

  return (
    <div className="space-y-6" data-testid="seller-payment-management-tab">
      {/* Top Financial KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#78716C] dark:text-[#A8A29E] block">إجمالي المدفوعات المؤكدة</span>
          <span className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
            {formatSAR(financialStats.totalCollected)}
          </span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block">مدفوعات ناجحة عبر البوابات والبطاقات</span>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#78716C] dark:text-[#A8A29E] block">حوالات بانتظار التأكيد</span>
          <span className="font-display text-2xl font-bold text-[#9A6B2F] dark:text-[#C99449] tabular-nums">
            {formatSAR(financialStats.pendingTransfersSum)}
          </span>
          <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] block">تحويلات بنكية تتطلب مطابقة الإيصال</span>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#78716C] dark:text-[#A8A29E] block">ضريبة القيمة المضافة المحسوبة (15%)</span>
          <span className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
            {formatSAR(financialStats.vatSum)}
          </span>
          <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] block">مضمنة في إجمالي المبيعات</span>
        </div>

        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-5 space-y-1">
          <span className="text-xs text-[#78716C] dark:text-[#A8A29E] block">الطلبات المستردة / الملغاة</span>
          <span className="font-display text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {financialStats.refundedCount} طلب
          </span>
          <span className="text-[11px] text-[#78716C] dark:text-[#A8A29E] block">تمت معالجة الاسترداد المالي</span>
        </div>
      </div>

      {/* Save feedback banner */}
      {saveFeedback && (
        <div className="p-4 rounded-xl bg-[#9A6B2F]/10 border border-[#9A6B2F]/30 text-xs font-medium text-[#9A6B2F] dark:text-[#C99449]">
          {saveFeedback}
        </div>
      )}

      {/* Main Settings Form: Gateways, Bank Transfer, Tax */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Payment Gateways Config */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
              <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                {isEn ? 'Payment Gateways & Methods' : 'بوابات وطرق الدفع المفعلة في المتجر'}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="payment-mode-select" className="text-xs text-[#78716C] dark:text-[#A8A29E]">وضع التشغيل:</label>
              <select
                id="payment-mode-select"
                value={draft.paymentMode}
                onChange={(e) => setDraft((p) => ({ ...p, paymentMode: e.target.value as 'sandbox' | 'live' }))}
                className="bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-lg px-2.5 py-1 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              >
                <option value="live">مباشر (Live Production)</option>
                <option value="sandbox">تجريبي (Sandbox Testing)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ALL_PAYMENT_METHODS.map((method) => {
              const checked = draft.enabledPaymentMethods.includes(method);
              return (
                <label
                  key={method}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#9A6B2F] bg-[#9A6B2F]/10 text-[#1C1917] dark:text-[#FAF8F5]'
                      : 'border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C] dark:text-[#A8A29E]'
                  }`}
                >
                  <span>{isEn ? PAYMENT_LABELS_MAP[method].en : PAYMENT_LABELS_MAP[method].ar}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePaymentMethod(method)}
                    className="accent-[#9A6B2F] w-4 h-4"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {/* Bank Transfer Configuration */}
        <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
            <FileText className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
            <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              {isEn ? 'Bank Transfer (IBAN) Configuration' : 'إعدادات التحويل البنكي وحساب الآيبان الرسمي'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="bank-name-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                اسم البنك
              </label>
              <input
                id="bank-name-input"
                type="text"
                value={draft.bankName}
                onChange={(e) => setDraft((p) => ({ ...p, bankName: e.target.value }))}
                placeholder="مصرف الراجحي"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="bank-beneficiary-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                اسم المستفيد / المؤسسة
              </label>
              <input
                id="bank-beneficiary-input"
                type="text"
                value={draft.bankBeneficiary}
                onChange={(e) => setDraft((p) => ({ ...p, bankBeneficiary: e.target.value }))}
                placeholder="مؤسسة أغوار العود للتجارة"
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <div>
              <label htmlFor="bank-iban-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                رقم الآيبان (IBAN)
              </label>
              <input
                id="bank-iban-input"
                type="text"
                dir="ltr"
                value={draft.bankIban}
                onChange={(e) => setDraft((p) => ({ ...p, bankIban: e.target.value }))}
                placeholder="SA0380000000608010192929"
                className="w-full text-right font-mono border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="bank-instructions-input" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3D1] mb-1">
                تعليمات التحويل للعميل في صفحة الدفع
              </label>
              <textarea
                id="bank-instructions-input"
                rows={2}
                value={draft.bankInstructions}
                onChange={(e) => setDraft((p) => ({ ...p, bankInstructions: e.target.value }))}
                placeholder="يرجى تحويل المبلغ المذكور إلى الحساب أعلاه وإدخال رقم مرجع الحوالة..."
                className="w-full border border-[#E7E2D8] dark:border-[#342F2A] bg-[#FAF8F5] dark:bg-[#141210] rounded-xl p-3 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9A6B2F] text-white text-xs font-bold hover:bg-[#825925] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ إعدادات وبوابات الدفع'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Seller Passcode Management Card */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
          <Lock className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
          <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
            تغيير كلمة دخول البائع
          </h3>
        </div>

        {passcodeMsg && (
          <div className="p-3 rounded-lg bg-[#9A6B2F]/10 text-xs font-medium text-[#9A6B2F]">
            {passcodeMsg}
          </div>
        )}

        <form onSubmit={handleUpdatePassword} className="flex flex-col sm:flex-row gap-3 items-center">
          <input
            type="password"
            required
            dir="ltr"
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder="كلمة المرور الجديدة (4 أحرف فأكثر)"
            className="w-full sm:w-72 font-mono bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#9A6B2F] text-xs font-semibold text-[#9A6B2F] hover:bg-[#9A6B2F]/10 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>تحديث كلمة المرور</span>
          </button>
        </form>
      </div>

      {/* Orders Payment Ledger & Verification Table */}
      <div className="bg-white dark:bg-[#26221E] border border-[#E7E2D8] dark:border-[#342F2A] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F2EFE9] dark:border-[#342F2A]">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#9A6B2F] dark:text-[#C99449]" />
            <h3 className="font-display text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              سجل المعاملات والمدفوعات للطلبات ({filteredOrders.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute right-3 top-2.5 w-4 h-4 text-[#78716C]" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="بحث برقم الطلب، العميل، أو المرجع..."
                className="w-56 pr-9 pl-3 py-2 bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#FAF8F5] dark:bg-[#141210] border border-[#E7E2D8] dark:border-[#342F2A] rounded-xl px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
            >
              <option value="all">جميع حالات الدفع</option>
              <option value="paid">مدفوع مؤكد</option>
              <option value="pending_transfer">بانتظار التحويل</option>
              <option value="cod_pending">دفع عند الاستلام</option>
              <option value="refunded">مسترد</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E7E2D8] dark:border-[#342F2A] text-[#78716C] dark:text-[#A8A29E]">
                <th className="py-3 px-3 font-semibold">رقم الطلب</th>
                <th className="py-3 px-3 font-semibold">العميل</th>
                <th className="py-3 px-3 font-semibold">طريقة الدفع</th>
                <th className="py-3 px-3 font-semibold">المبلغ الإجمالي</th>
                <th className="py-3 px-3 font-semibold">حالة الدفع</th>
                <th className="py-3 px-3 font-semibold">المرجع المالي / الحوالة</th>
                <th className="py-3 px-3 font-semibold text-center">الإجراءات السريعة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9] dark:divide-[#342F2A]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#78716C] dark:text-[#A8A29E]">
                    لا توجد طلبات مطابقة لفلاتر الدفع الحالية.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => {
                  const pStatus = o.paymentStatus || (o.paymentMethod === PaymentMethodId.BANK_TRANSFER ? 'pending_transfer' : 'paid');
                  return (
                    <tr key={o.orderNumber} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#1E1B18]/60 transition-colors">
                      <td className="py-3.5 px-3 font-mono font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        #{o.orderNumber}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-semibold block text-[#1C1917] dark:text-[#FAF8F5]">{o.customer.fullName}</span>
                        <span className="text-[11px] text-[#78716C]" dir="ltr">{o.customer.phone}</span>
                      </td>
                      <td className="py-3.5 px-3 text-[#57534E] dark:text-[#D6D3D1]">
                        {o.paymentLabel}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                        {formatSAR(o.total)}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            pStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : pStatus === 'pending_transfer'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : pStatus === 'refunded'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {pStatus === 'paid'
                            ? 'مدفوع مؤكد'
                            : pStatus === 'pending_transfer'
                            ? 'بانتظار التحويل'
                            : pStatus === 'refunded'
                            ? 'مسترد مالي'
                            : 'عند الاستلام'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-xs text-[#78716C]">
                        {o.paymentReference || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {pStatus !== 'paid' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onOrderPaymentUpdated(o.orderNumber, 'paid', o.paymentReference || 'تأكيد اليدوي من البائع');
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700 cursor-pointer text-[11px]"
                            >
                              تأكيد السداد
                            </button>
                          )}
                          {pStatus !== 'refunded' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onOrderPaymentUpdated(o.orderNumber, 'refunded', 'استرداد مالي معتمد');
                              }}
                              className="px-2.5 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200 cursor-pointer text-[11px]"
                            >
                              استرداد
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
