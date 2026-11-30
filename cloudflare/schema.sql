-- Cloudflare D1 Database Schema for Aghwar Oud Store (أغوار العود)
-- Run manually via: npx wrangler d1 execute aghwar-oud-db --file=./cloudflare/schema.sql
-- Note: The Pages Function (/functions/api/[[path]].ts) also auto-initializes these tables on first request.

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customers (
  uid TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'الرياض',
  address TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'ar',
  theme TEXT NOT NULL DEFAULT 'light',
  marketing_opt_in INTEGER NOT NULL DEFAULT 1,
  order_updates INTEGER NOT NULL DEFAULT 1,
  restock_alerts INTEGER NOT NULL DEFAULT 1,
  flash_offers INTEGER NOT NULL DEFAULT 1,
  new_arrivals INTEGER NOT NULL DEFAULT 1,
  auth_provider TEXT NOT NULL DEFAULT 'email',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);

CREATE TABLE IF NOT EXISTS orders (
  order_number TEXT PRIMARY KEY,
  user_id TEXT DEFAULT '',
  customer_email TEXT DEFAULT '',
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_city TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  customer_notes TEXT DEFAULT '',
  payment_method TEXT NOT NULL,
  payment_label TEXT NOT NULL,
  status TEXT NOT NULL,
  subtotal REAL NOT NULL,
  shipping_fee REAL NOT NULL,
  cod_fee REAL NOT NULL,
  vat_included REAL NOT NULL,
  total REAL NOT NULL,
  items_json TEXT NOT NULL,
  installments_json TEXT DEFAULT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  promo_code TEXT NOT NULL DEFAULT '',
  discount_percent INTEGER NOT NULL DEFAULT 0,
  target_segment TEXT NOT NULL DEFAULT 'all_subscribers',
  recipient_count INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_by_uid TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_offers_active ON offers(active);

CREATE TABLE IF NOT EXISTS restock_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT DEFAULT '',
  customer_email TEXT DEFAULT '',
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL DEFAULT '',
  variant_id TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  order_number TEXT DEFAULT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
