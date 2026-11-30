import { desc, eq } from 'drizzle-orm';
import { OfferCampaign, Order } from '../types/store.ts';
import { db, isCloudSqlConfigured } from './index.ts';
import { offers, orders, users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  extra?: {
    displayName?: string;
    phone?: string;
    city?: string;
    address?: string;
    marketingOptIn?: boolean;
  }
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: extra?.displayName ?? '',
        phone: extra?.phone ?? '',
        city: extra?.city ?? 'الرياض',
        address: extra?.address ?? '',
        marketingOptIn: extra?.marketingOptIn ?? true,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(extra?.displayName !== undefined ? { displayName: extra.displayName } : {}),
          ...(extra?.phone !== undefined ? { phone: extra.phone } : {}),
          ...(extra?.city !== undefined ? { city: extra.city } : {}),
          ...(extra?.address !== undefined ? { address: extra.address } : {}),
          ...(extra?.marketingOptIn !== undefined ? { marketingOptIn: extra.marketingOptIn } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUsers() {
  try {
    return await db.select().from(users).orderBy(desc(users.updatedAt));
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function syncOrderToCloudSql(order: Order): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    let linkedUserId: number | null = null;
    if (order.userId && order.customerEmail) {
      const userRow = await getOrCreateUser(order.userId, order.customerEmail, {
        displayName: order.customer.fullName,
        phone: order.customer.phone,
        city: order.customer.city,
        address: order.customer.address,
      });
      linkedUserId = userRow?.id ?? null;
    }

    await db
      .insert(orders)
      .values({
        orderNumber: order.orderNumber,
        userId: linkedUserId,
        firebaseUid: order.userId ?? null,
        customerEmail: order.customerEmail ?? null,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentLabel: order.paymentLabel,
        customerJson: order.customer,
        itemsJson: order.items,
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        codFee: order.codFee,
        vatIncluded: order.vatIncluded,
        total: order.total,
        createdAt: new Date(order.createdAt),
      })
      .onConflictDoUpdate({
        target: orders.orderNumber,
        set: {
          status: order.status,
        },
      });
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateOrderStatusInCloudSql(
  orderNumber: string,
  status: string
): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db
      .update(orders)
      .set({ status })
      .where(eq(orders.orderNumber, orderNumber));
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function syncOfferToCloudSql(offer: OfferCampaign): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  try {
    await db
      .insert(offers)
      .values({
        offerId: offer.id,
        title: offer.title,
        message: offer.message,
        promoCode: offer.promoCode,
        discountPercent: offer.discountPercent,
        targetSegment: offer.targetSegment,
        recipientCount: offer.recipientCount,
        active: offer.active,
        createdByUid: offer.createdByUid,
        createdAt: new Date(offer.createdAt),
      })
      .onConflictDoUpdate({
        target: offers.offerId,
        set: {
          active: offer.active,
        },
      });
  } catch (error) {
    console.error('Database query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
