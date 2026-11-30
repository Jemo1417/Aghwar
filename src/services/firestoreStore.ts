import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CustomerSubscriber,
  NotificationPreferences,
  OfferCampaign,
  OfferTargetSegment,
  Order,
  OrderStatus,
  PaymentMethodId,
  Product,
  UserProfile,
} from '../types/store';
import { clampBlueprintString, sanitizeFirestoreId } from '../utils/commerce';

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return new Date().toISOString();
}

export async function fetchOrCreateUserAccount(
  user: User,
  localProfile: UserProfile,
  localPrefs: NotificationPreferences
): Promise<{
  profile: UserProfile;
  preferences: NotificationPreferences;
  subscriber: CustomerSubscriber;
}> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    const profile: UserProfile = {
      displayName: String(data.displayName ?? localProfile.displayName ?? user.displayName ?? ''),
      phone: String(data.phone ?? localProfile.phone ?? ''),
      city: String(data.city ?? localProfile.city ?? 'الرياض'),
      address: String(data.address ?? localProfile.address ?? ''),
      language: data.language === 'en' ? 'en' : 'ar',
      theme: data.theme === 'dark' ? 'dark' : 'light',
      marketingOptIn: typeof data.marketingOptIn === 'boolean' ? data.marketingOptIn : true,
    };
    const preferences: NotificationPreferences = {
      browserPushEnabled: localPrefs.browserPushEnabled,
      orderUpdates: typeof data.orderUpdates === 'boolean' ? data.orderUpdates : true,
      restockAlerts: typeof data.restockAlerts === 'boolean' ? data.restockAlerts : true,
      flashOffers: typeof data.flashOffers === 'boolean' ? data.flashOffers : true,
      newArrivals: typeof data.newArrivals === 'boolean' ? data.newArrivals : true,
    };
    const subscriber: CustomerSubscriber = {
      uid: user.uid,
      email: String(data.email ?? user.email ?? ''),
      displayName: profile.displayName,
      phone: profile.phone,
      city: profile.city,
      address: profile.address,
      language: profile.language,
      theme: profile.theme,
      marketingOptIn: Boolean(profile.marketingOptIn),
      orderUpdates: preferences.orderUpdates,
      restockAlerts: preferences.restockAlerts,
      flashOffers: preferences.flashOffers,
      newArrivals: preferences.newArrivals,
      createdAt: timestampToIso(data.createdAt),
      updatedAt: timestampToIso(data.updatedAt),
    };
    return { profile, preferences, subscriber };
  }

  const email = clampBlueprintString(user.email || '', 160);
  const displayName = clampBlueprintString(
    localProfile.displayName || user.displayName || email.split('@')[0] || 'عميل أغوار',
    120
  );
  const phone = clampBlueprintString(localProfile.phone || '', 24);
  const city = clampBlueprintString(localProfile.city || 'الرياض', 80) || 'الرياض';
  const address = clampBlueprintString(localProfile.address || '', 240);
  const marketingOptIn = localProfile.marketingOptIn ?? true;

  const payload = {
    uid: user.uid,
    email,
    displayName,
    phone,
    city,
    address,
    language: localProfile.language === 'en' ? 'en' : 'ar',
    theme: localProfile.theme === 'dark' ? 'dark' : 'light',
    marketingOptIn: Boolean(marketingOptIn),
    orderUpdates: Boolean(localPrefs.orderUpdates),
    restockAlerts: Boolean(localPrefs.restockAlerts),
    flashOffers: Boolean(localPrefs.flashOffers),
    newArrivals: Boolean(localPrefs.newArrivals),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const mergedProfile: UserProfile = {
    displayName,
    phone,
    city,
    address,
    language: payload.language as 'ar' | 'en',
    theme: payload.theme as 'light' | 'dark',
    marketingOptIn: payload.marketingOptIn,
  };
  const mergedPrefs: NotificationPreferences = {
    ...localPrefs,
    orderUpdates: payload.orderUpdates,
    restockAlerts: payload.restockAlerts,
    flashOffers: payload.flashOffers,
    newArrivals: payload.newArrivals,
  };
  const nowIso = new Date().toISOString();
  return {
    profile: mergedProfile,
    preferences: mergedPrefs,
    subscriber: {
      uid: user.uid,
      email,
      displayName,
      phone,
      city,
      address,
      language: mergedProfile.language,
      theme: mergedProfile.theme,
      marketingOptIn: payload.marketingOptIn,
      orderUpdates: payload.orderUpdates,
      restockAlerts: payload.restockAlerts,
      flashOffers: payload.flashOffers,
      newArrivals: payload.newArrivals,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export async function saveUserAccountToFirestore(
  user: User,
  profile: UserProfile,
  prefs: NotificationPreferences
): Promise<void> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const email = clampBlueprintString(user.email || '', 160);
  const displayName = clampBlueprintString(profile.displayName || user.displayName || '', 120);
  const phone = clampBlueprintString(profile.phone || '', 24);
  const city = clampBlueprintString(profile.city || 'الرياض', 80) || 'الرياض';
  const address = clampBlueprintString(profile.address || '', 240);

  if (existingSnap.exists()) {
    try {
      await updateDoc(docRef, {
        email,
        displayName,
        phone,
        city,
        address,
        language: profile.language === 'en' ? 'en' : 'ar',
        theme: profile.theme === 'dark' ? 'dark' : 'light',
        marketingOptIn: Boolean(profile.marketingOptIn ?? true),
        orderUpdates: Boolean(prefs.orderUpdates),
        restockAlerts: Boolean(prefs.restockAlerts),
        flashOffers: Boolean(prefs.flashOffers),
        newArrivals: Boolean(prefs.newArrivals),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(docRef, {
        uid: user.uid,
        email,
        displayName,
        phone,
        city,
        address,
        language: profile.language === 'en' ? 'en' : 'ar',
        theme: profile.theme === 'dark' ? 'dark' : 'light',
        marketingOptIn: Boolean(profile.marketingOptIn ?? true),
        orderUpdates: Boolean(prefs.orderUpdates),
        restockAlerts: Boolean(prefs.restockAlerts),
        flashOffers: Boolean(prefs.flashOffers),
        newArrivals: Boolean(prefs.newArrivals),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function saveCustomerOrderToFirestore(
  user: User,
  order: Order
): Promise<void> {
  const orderId = sanitizeFirestoreId(order.orderNumber).slice(0, 32);
  const path = `orders/${orderId}`;
  const docRef = doc(db, 'orders', orderId);

  const itemsSummaryRaw = order.items
    .map((item) => `${item.name} (${item.variantLabel}) × ${item.quantity}`)
    .join('، ');
  const itemsSummary =
    clampBlueprintString(itemsSummaryRaw || 'طلب من متجر أغوار للعود', 1000) ||
    'طلب من متجر أغوار للعود';

  const payload = {
    orderNumber: orderId,
    userId: user.uid,
    customerEmail: clampBlueprintString(user.email || '', 160),
    customerName:
      clampBlueprintString(order.customer.fullName || user.displayName || 'عميل أغوار', 120) ||
      'عميل أغوار',
    customerPhone: clampBlueprintString(order.customer.phone || '0500000000', 24) || '0500000000',
    customerCity: clampBlueprintString(order.customer.city || 'الرياض', 80) || 'الرياض',
    customerAddress:
      clampBlueprintString(order.customer.address || 'المملكة العربية السعودية', 240) ||
      'المملكة العربية السعودية',
    paymentMethod: order.paymentMethod,
    paymentLabel: clampBlueprintString(order.paymentLabel || 'دفع إلكتروني', 80) || 'دفع إلكتروني',
    status: OrderStatus.CONFIRMED,
    subtotal: Math.max(0, Number(order.subtotal) || 0),
    shippingFee: Math.max(0, Number(order.shippingFee) || 0),
    codFee: Math.max(0, Number(order.codFee) || 0),
    vatIncluded: Math.max(0, Number(order.vatIncluded) || 0),
    total: Math.max(0, Number(order.total) || 0),
    itemsSummary,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderNumber: string,
  status: OrderStatus
): Promise<void> {
  const orderId = sanitizeFirestoreId(orderNumber).slice(0, 32);
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserOrdersFromFirestore(
  uid: string,
  isAdmin: boolean,
  onOrders: (orders: Order[]) => void
): Unsubscribe {
  const path = 'orders';
  const ref = isAdmin
    ? collection(db, 'orders')
    : query(collection(db, 'orders'), where('userId', '==', uid));

  return onSnapshot(
    ref,
    (snapshot) => {
      const parsed: Order[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const orderNumber = String(d.orderNumber ?? docSnap.id);
        return {
          orderNumber,
          createdAt: timestampToIso(d.createdAt),
          status: (d.status as OrderStatus) || OrderStatus.CONFIRMED,
          paymentMethod: (d.paymentMethod as PaymentMethodId) || PaymentMethodId.MADA,
          paymentLabel: String(d.paymentLabel ?? 'بطاقة مدى (Mada)'),
          customer: {
            fullName: String(d.customerName ?? ''),
            phone: String(d.customerPhone ?? ''),
            city: String(d.customerCity ?? 'الرياض'),
            address: String(d.customerAddress ?? ''),
            notes: d.itemsSummary ? String(d.itemsSummary) : undefined,
          },
          items: d.itemsSummary
            ? [
                {
                  productId: 'cloud-summary',
                  variantId: 'summary',
                  name: String(d.itemsSummary),
                  variantLabel: 'ملخص الطلب السحابي',
                  price: Number(d.subtotal ?? d.total ?? 0),
                  quantity: 1,
                  image: '/images/salla/qR5rA5Q4yQ2Z2sG2H1iY5X4xQ3tG8uI9xN5yV6A2.jpg',
                },
              ]
            : [],
          subtotal: Number(d.subtotal ?? 0),
          shippingFee: Number(d.shippingFee ?? 0),
          codFee: Number(d.codFee ?? 0),
          vatIncluded: Number(d.vatIncluded ?? 0),
          total: Number(d.total ?? 0),
        };
      });

      parsed.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onOrders(parsed);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeOffersFromFirestore(
  isAdmin: boolean,
  onOffers: (offers: OfferCampaign[]) => void
): Unsubscribe {
  const path = 'offers';
  const ref = isAdmin
    ? collection(db, 'offers')
    : query(collection(db, 'offers'), where('active', '==', true));

  return onSnapshot(
    ref,
    (snapshot) => {
      const offers: OfferCampaign[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          message: String(d.message ?? ''),
          promoCode: String(d.promoCode ?? ''),
          discountPercent: Number(d.discountPercent ?? 0),
          targetSegment: (d.targetSegment as OfferTargetSegment) || 'all_subscribers',
          recipientCount: Number(d.recipientCount ?? 0),
          active: Boolean(d.active),
          createdByUid: String(d.createdByUid ?? ''),
          createdAt: timestampToIso(d.createdAt),
        };
      });
      offers.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onOffers(offers);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function listCustomersForAdmin(): Promise<CustomerSubscriber[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, 'users'));
    const list: CustomerSubscriber[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid ?? docSnap.id),
        email: String(d.email ?? ''),
        displayName: String(d.displayName ?? ''),
        phone: String(d.phone ?? ''),
        city: String(d.city ?? 'الرياض'),
        address: String(d.address ?? ''),
        language: d.language === 'en' ? 'en' : 'ar',
        theme: d.theme === 'dark' ? 'dark' : 'light',
        marketingOptIn: Boolean(d.marketingOptIn),
        orderUpdates: Boolean(d.orderUpdates),
        restockAlerts: Boolean(d.restockAlerts),
        flashOffers: Boolean(d.flashOffers),
        newArrivals: Boolean(d.newArrivals),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      };
    });
    list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOfferCampaignInFirestore(
  adminUser: User,
  input: {
    title: string;
    message: string;
    promoCode: string;
    discountPercent: number;
    targetSegment: OfferTargetSegment;
    recipientCount: number;
  }
): Promise<string> {
  const offerId = sanitizeFirestoreId(`offer-${Date.now()}`);
  const path = `offers/${offerId}`;
  const docRef = doc(db, 'offers', offerId);

  const payload = {
    title: clampBlueprintString(input.title, 140),
    message: clampBlueprintString(input.message, 600),
    promoCode: clampBlueprintString(input.promoCode.toUpperCase(), 32),
    discountPercent: Math.max(0, Math.min(90, Math.round(Number(input.discountPercent) || 0))),
    targetSegment: input.targetSegment,
    recipientCount: Math.max(0, Math.round(Number(input.recipientCount) || 0)),
    active: true,
    createdByUid: adminUser.uid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return offerId;
}

export async function toggleOfferActiveInFirestore(
  offerId: string,
  active: boolean
): Promise<void> {
  const cleanId = sanitizeFirestoreId(offerId);
  const path = `offers/${cleanId}`;
  try {
    await updateDoc(doc(db, 'offers', cleanId), { active });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveRestockSubscriptionToFirestore(
  user: User,
  product: Product,
  variantId: string,
  phone: string
): Promise<void> {
  const subId = sanitizeFirestoreId(`${user.uid}-${product.id}-${variantId}`);
  const path = `restockSubscriptions/${subId}`;
  const docRef = doc(db, 'restockSubscriptions', subId);

  try {
    await setDoc(docRef, {
      userId: user.uid,
      productId: clampBlueprintString(product.id, 128),
      productName: clampBlueprintString(product.name, 160),
      variantId: clampBlueprintString(variantId, 80),
      customerEmail: clampBlueprintString(user.email || '', 160),
      customerPhone: clampBlueprintString(phone, 24),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
