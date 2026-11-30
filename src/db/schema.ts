import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('').notNull(),
  phone: text('phone').default('').notNull(),
  city: text('city').default('الرياض').notNull(),
  address: text('address').default('').notNull(),
  marketingOptIn: boolean('marketing_opt_in').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  firebaseUid: text('firebase_uid'),
  customerEmail: text('customer_email'),
  status: text('status').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentLabel: text('payment_label').notNull(),
  customerJson: jsonb('customer_json').notNull(),
  itemsJson: jsonb('items_json').notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  shippingFee: doublePrecision('shipping_fee').notNull(),
  codFee: doublePrecision('cod_fee').notNull(),
  vatIncluded: doublePrecision('vat_included').notNull(),
  total: doublePrecision('total').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const offers = pgTable('offers', {
  id: serial('id').primaryKey(),
  offerId: text('offer_id').notNull().unique(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  promoCode: text('promo_code').default('').notNull(),
  discountPercent: integer('discount_percent').default(0).notNull(),
  targetSegment: text('target_segment').default('all_subscribers').notNull(),
  recipientCount: integer('recipient_count').default(0).notNull(),
  active: boolean('active').default(true).notNull(),
  createdByUid: text('created_by_uid').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  customerUser: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));
