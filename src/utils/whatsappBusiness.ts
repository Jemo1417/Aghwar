import { Order, OrderStatus, WhatsAppNotificationLog } from '../types/store';
import { formatSAR } from './commerce';

export interface WhatsAppCloudConfig {
  accessToken?: string;
  phoneNumberId?: string;
  apiVersion?: string;
  templateName?: string;
  templateLang?: string;
  storeName?: string;
  appUrl?: string;
}

export const WHATSAPP_STATUS_COPY: Record<
  OrderStatus,
  { titleAr: string; detailAr: string; stageLabel: string }
> = {
  [OrderStatus.CONFIRMED]: {
    titleAr: 'تم تأكيد طلبك بنجاح',
    detailAr: 'تم استلام طلبك واعتماده، وسنبدأ بتجهيز وتغليف طلبك بعناية.',
    stageLabel: 'مؤكد',
  },
  [OrderStatus.PREPARING]: {
    titleAr: 'طلبك قيد التجهيز والتغليف',
    detailAr: 'يتم الآن فحص جودة العود وتغليف طلبك الفاخر تمهيداً لتسليمه لشركة الشحن.',
    stageLabel: 'قيد التجهيز',
  },
  [OrderStatus.SHIPPED]: {
    titleAr: 'تم شحن طلبك وهو في الطريق إليك',
    detailAr: 'انطلقت شحنتك عبر التوصيل المبرد وسيتواصل معك المندوب قبل التسليم.',
    stageLabel: 'تم الشحن',
  },
  [OrderStatus.DELIVERED]: {
    titleAr: 'تم تسليم طلبك بنجاح',
    detailAr: 'نتمنى أن ينال طيب أغوار العود إعجابك. يسعدنا تقييمك ومشاركتنا تجربتك.',
    stageLabel: 'تم التسليم',
  },
};

/**
 * Normalizes a Saudi mobile number into E.164 numeric format without '+' (e.g. 966551234567).
 * Returns null if the number is not a valid Saudi mobile number.
 */
export function normalizeSaudiWhatsAppPhone(phone: string): string | null {
  const digitsOnly = String(phone || '').replace(/[^\d+]/g, '');
  const stripped = digitsOnly.replace(/^\+/, '');

  if (/^05\d{8}$/.test(stripped)) {
    return `966${stripped.slice(1)}`;
  }
  if (/^9665\d{8}$/.test(stripped)) {
    return stripped;
  }
  if (/^009665\d{8}$/.test(stripped)) {
    return stripped.slice(2);
  }
  return null;
}

export function formatDisplayWhatsAppPhone(e164Digits: string): string {
  if (/^9665\d{8}$/.test(e164Digits)) {
    return `+966 ${e164Digits.slice(3, 5)} ${e164Digits.slice(5, 8)} ${e164Digits.slice(8)}`;
  }
  return `+${e164Digits}`;
}

export function buildWhatsAppOrderMessage(
  order: Order,
  event: 'order_confirmed' | 'status_update',
  options?: { storeName?: string; appUrl?: string }
): string {
  const storeName = options?.storeName?.trim() || 'أغوار العود';
  const copy = WHATSAPP_STATUS_COPY[order.status] || WHATSAPP_STATUS_COPY[OrderStatus.CONFIRMED];
  const trackingLine = options?.appUrl
    ? `\nرابط متابعة الطلب: ${options.appUrl.replace(/\/$/, '')}/?track=${encodeURIComponent(order.orderNumber)}`
    : '';

  if (event === 'order_confirmed') {
    const itemsSummary = order.items
      .slice(0, 5)
      .map((item) => `• ${item.name} (${item.variantLabel}) × ${item.quantity}`)
      .join('\n');

    return [
      `مرحباً ${order.customer.fullName}،`,
      `${copy.titleAr} في متجر ${storeName}.`,
      `رقم الطلب: #${order.orderNumber}`,
      `الحالة: ${copy.stageLabel}`,
      `الإجمالي: ${formatSAR(order.total)} (${order.paymentLabel})`,
      `العنوان: ${order.customer.city} — ${order.customer.address}`,
      itemsSummary ? `المنتجات:\n${itemsSummary}` : '',
      copy.detailAr,
    ]
      .filter(Boolean)
      .join('\n')
      .concat(trackingLine);
  }

  return [
    `تحديث فوري لطلبك من ${storeName}`,
    `مرحباً ${order.customer.fullName}،`,
    `رقم الطلب: #${order.orderNumber}`,
    `الحالة الحالية: ${copy.titleAr}`,
    copy.detailAr,
    `المدينة: ${order.customer.city} · الإجمالي: ${formatSAR(order.total)}`,
  ]
    .join('\n')
    .concat(trackingLine);
}

export function buildWhatsAppDirectLink(phone: string, messageText: string): string {
  const normalized = normalizeSaudiWhatsAppPhone(phone);
  const safeBase = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  return `${safeBase}?text=${encodeURIComponent(messageText)}`;
}

export function buildWhatsAppCloudPayload(
  recipientE164: string,
  messageText: string,
  order: Order,
  config?: Pick<WhatsAppCloudConfig, 'templateName' | 'templateLang'>
): Record<string, unknown> {
  const templateName = config?.templateName?.trim();
  const statusCopy =
    WHATSAPP_STATUS_COPY[order.status] || WHATSAPP_STATUS_COPY[OrderStatus.CONFIRMED];

  if (templateName) {
    return {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipientE164,
      type: 'template',
      template: {
        name: templateName,
        language: { code: config?.templateLang?.trim() || 'ar' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: order.customer.fullName },
              { type: 'text', text: `#${order.orderNumber}` },
              { type: 'text', text: statusCopy.titleAr },
              { type: 'text', text: formatSAR(order.total) },
            ],
          },
        ],
      },
    };
  }

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: recipientE164,
    type: 'text',
    text: {
      preview_url: false,
      body: messageText,
    },
  };
}

export function isWhatsAppCloudConfigured(config?: WhatsAppCloudConfig): boolean {
  return Boolean(config?.accessToken?.trim() && config?.phoneNumberId?.trim());
}

/**
 * Triggers a WhatsApp Business Cloud API notification for an order event.
 * Always calls Meta's official Graph API endpoint when server secrets are configured,
 * and gracefully returns a structured fallback log when credentials are not yet configured.
 */
export async function dispatchWhatsAppOrderAlert(
  order: Order,
  event: 'order_confirmed' | 'status_update',
  config: WhatsAppCloudConfig,
  fetchImpl: typeof fetch = fetch
): Promise<WhatsAppNotificationLog> {
  const sentAt = new Date().toISOString();
  const id = `wa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const recipientE164 = normalizeSaudiWhatsAppPhone(order.customer.phone);
  const messageText = buildWhatsAppOrderMessage(order, event, {
    storeName: config.storeName,
    appUrl: config.appUrl,
  });
  const waLink = buildWhatsAppDirectLink(order.customer.phone, messageText);

  if (!recipientE164) {
    return {
      id,
      event,
      orderStatus: order.status,
      deliveryStatus: 'failed',
      mode: 'cloud_api',
      recipientPhone: order.customer.phone,
      messagePreview: messageText,
      waLink,
      sentAt,
      error: 'رقم جوال العميل غير صالح لإرسال رسالة واتساب.',
    };
  }

  if (!isWhatsAppCloudConfigured(config)) {
    return {
      id,
      event,
      orderStatus: order.status,
      deliveryStatus: 'fallback_ready',
      mode: 'wa_link_fallback',
      recipientPhone: recipientE164,
      messagePreview: messageText,
      waLink,
      sentAt,
    };
  }

  const rawVersion = (config.apiVersion || 'v21.0').trim();
  const safeVersion = /^v\d+\.\d+$/.test(rawVersion) ? rawVersion : 'v21.0';
  const safePhoneId = encodeURIComponent(config.phoneNumberId!.trim());
  const endpoint = `https://graph.facebook.com/${safeVersion}/${safePhoneId}/messages`;

  const payload = buildWhatsAppCloudPayload(recipientE164, messageText, order, {
    templateName: config.templateName,
    templateLang: config.templateLang,
  });

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      return {
        id,
        event,
        orderStatus: order.status,
        deliveryStatus: 'failed',
        mode: 'cloud_api',
        recipientPhone: recipientE164,
        messagePreview: messageText,
        waLink,
        sentAt,
        error: body?.error?.message || `WhatsApp Cloud API returned HTTP ${response.status}`,
      };
    }

    return {
      id,
      event,
      orderStatus: order.status,
      deliveryStatus: 'sent',
      mode: 'cloud_api',
      recipientPhone: recipientE164,
      messageId: body?.messages?.[0]?.id,
      messagePreview: messageText,
      waLink,
      sentAt,
    };
  } catch (err) {
    return {
      id,
      event,
      orderStatus: order.status,
      deliveryStatus: 'failed',
      mode: 'cloud_api',
      recipientPhone: recipientE164,
      messagePreview: messageText,
      waLink,
      sentAt,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بخدمة WhatsApp Business API.',
    };
  }
}
