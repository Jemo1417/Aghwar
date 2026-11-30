import {
  CloudAccountUser,
  CustomerSubscriber,
  NotificationPreferences,
  OfferCampaign,
  OfferTargetSegment,
  Order,
  UserProfile,
} from '../types/store';

const CF_SESSION_TOKEN_KEY = 'aghwar_cf_session_token_v1';

export type DatabaseBackendLabel = 'cloudflare-d1' | 'cloudflare-kv' | 'memory' | 'local-file';

export function getStoredCloudflareToken(): string | null {
  try {
    return localStorage.getItem(CF_SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredCloudflareToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(CF_SESSION_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(CF_SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getCloudflareAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredCloudflareToken();
  return {
    ...(extra || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface CloudflareSessionResponse {
  authenticated: boolean;
  databaseBackend?: DatabaseBackendLabel;
  user: CloudAccountUser | null;
  profile?: UserProfile;
  preferences?: NotificationPreferences;
  subscriber?: CustomerSubscriber;
}

export async function fetchCloudflareSession(): Promise<CloudflareSessionResponse> {
  const res = await fetch('/api/customers/me', {
    headers: getCloudflareAuthHeaders(),
  });
  if (!res.ok) {
    return { authenticated: false, user: null };
  }
  return (await res.json()) as CloudflareSessionResponse;
}

export interface CloudflareLoginResult {
  sessionToken: string;
  databaseBackend?: DatabaseBackendLabel;
  user: CloudAccountUser;
  profile: UserProfile;
  preferences: NotificationPreferences;
  subscriber: CustomerSubscriber;
}

export async function loginWithEmailToCloudflare(input: {
  email: string;
  displayName?: string;
  phone?: string;
  adminKey?: string;
  profile: UserProfile;
  preferences: NotificationPreferences;
}): Promise<CloudflareLoginResult> {
  const res = await fetch('/api/customers/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as Partial<CloudflareLoginResult> & { error?: string };
  if (!res.ok || !data.sessionToken || !data.user || !data.profile || !data.preferences) {
    throw new Error(data.error || 'تعذر تسجيل الدخول في قاعدة بيانات Cloudflare.');
  }
  setStoredCloudflareToken(data.sessionToken);
  return data as CloudflareLoginResult;
}

export async function loginWithGoogleTokenToCloudflare(input: {
  idToken: string;
  photoURL?: string | null;
  profile: UserProfile;
  preferences: NotificationPreferences;
}): Promise<CloudflareLoginResult> {
  const res = await fetch('/api/customers/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idToken: input.idToken,
      profile: input.profile,
      preferences: input.preferences,
    }),
  });
  const data = (await res.json()) as Partial<CloudflareLoginResult> & { error?: string };
  if (!res.ok || !data.sessionToken || !data.user || !data.profile || !data.preferences) {
    throw new Error(data.error || 'تعذر مزامنة دخول Google مع Cloudflare.');
  }
  setStoredCloudflareToken(data.sessionToken);
  if (input.photoURL) {
    data.user.photoURL = input.photoURL;
  }
  return data as CloudflareLoginResult;
}

export async function logoutFromCloudflare(): Promise<void> {
  try {
    await fetch('/api/customers/logout', {
      method: 'POST',
      headers: getCloudflareAuthHeaders(),
    });
  } finally {
    setStoredCloudflareToken(null);
  }
}

export async function saveProfileToCloudflare(
  profile: UserProfile,
  preferences: NotificationPreferences
): Promise<{
  databaseBackend?: DatabaseBackendLabel;
  profile: UserProfile;
  preferences: NotificationPreferences;
  subscriber: CustomerSubscriber;
}> {
  const res = await fetch('/api/customers/profile', {
    method: 'PUT',
    headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ profile, preferences }),
  });
  const data = (await res.json()) as {
    error?: string;
    databaseBackend?: DatabaseBackendLabel;
    profile?: UserProfile;
    preferences?: NotificationPreferences;
    subscriber?: CustomerSubscriber;
  };
  if (!res.ok || !data.profile || !data.preferences || !data.subscriber) {
    throw new Error(data.error || 'تعذر حفظ الملف في قاعدة بيانات Cloudflare.');
  }
  return {
    databaseBackend: data.databaseBackend,
    profile: data.profile,
    preferences: data.preferences,
    subscriber: data.subscriber,
  };
}

export async function fetchCustomersFromCloudflare(): Promise<CustomerSubscriber[]> {
  const res = await fetch('/api/customers', {
    headers: getCloudflareAuthHeaders(),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { customers?: CustomerSubscriber[]; error?: string };
  return Array.isArray(data.customers) ? data.customers : [];
}

export async function fetchOffersFromCloudflare(): Promise<OfferCampaign[]> {
  const res = await fetch('/api/offers', {
    headers: getCloudflareAuthHeaders(),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { offers?: OfferCampaign[] };
  return Array.isArray(data.offers) ? data.offers : [];
}

export async function createOfferInCloudflare(input: {
  title: string;
  message: string;
  promoCode: string;
  discountPercent: number;
  targetSegment: OfferTargetSegment;
}): Promise<OfferCampaign> {
  const res = await fetch('/api/offers', {
    method: 'POST',
    headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as { offer?: OfferCampaign; error?: string };
  if (!res.ok || !data.offer) {
    throw new Error(data.error || 'تعذر إرسال العرض في قاعدة بيانات Cloudflare.');
  }
  return data.offer;
}

export async function toggleOfferInCloudflare(
  offerId: string,
  active: boolean
): Promise<OfferCampaign> {
  const res = await fetch(`/api/offers/${encodeURIComponent(offerId)}`, {
    method: 'PATCH',
    headers: getCloudflareAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ active }),
  });
  const data = (await res.json()) as { offer?: OfferCampaign; error?: string };
  if (!res.ok || !data.offer) {
    throw new Error(data.error || 'تعذر تحديث حالة العرض.');
  }
  return data.offer;
}

export async function fetchOrdersFromCloudflare(): Promise<Order[]> {
  const res = await fetch('/api/orders', {
    headers: getCloudflareAuthHeaders(),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { orders?: Order[] };
  return Array.isArray(data.orders) ? data.orders : [];
}
