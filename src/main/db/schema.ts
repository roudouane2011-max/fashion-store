export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA cache_size = -20000;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL CHECK(role IN ('owner','manager','cashier')),
  phone         TEXT,
  is_active     INTEGER DEFAULT 1,
  created_at    TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  model_code      TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  category        TEXT NOT NULL,
  gender          TEXT DEFAULT 'رجالي',
  brand           TEXT,
  retail_price    REAL NOT NULL CHECK(retail_price >= 0),
  wholesale_price REAL NOT NULL DEFAULT 0 CHECK(wholesale_price >= 0),
  cost_price      REAL NOT NULL DEFAULT 0 CHECK(cost_price >= 0),
  image_path      TEXT,
  is_active       INTEGER DEFAULT 1,
  created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at      TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_variants (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id       INTEGER NOT NULL,
  size             TEXT NOT NULL,
  color            TEXT NOT NULL,
  color_hex        TEXT DEFAULT '#1e293b',
  sku              TEXT UNIQUE NOT NULL,
  barcode          TEXT UNIQUE NOT NULL,
  stock_quantity   INTEGER DEFAULT 0 CHECK(stock_quantity >= 0),
  reorder_level    INTEGER DEFAULT 3,
  is_active        INTEGER DEFAULT 1,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE VIRTUAL TABLE IF NOT EXISTS products_fts USING fts5(
  name, model_code, category, brand,
  content=products, content_rowid=id
);

CREATE TRIGGER IF NOT EXISTS products_ai AFTER INSERT ON products BEGIN
  INSERT INTO products_fts(rowid, name, model_code, category, brand)
  VALUES (new.id, new.name, new.model_code, new.category, new.brand);
END;

CREATE TRIGGER IF NOT EXISTS products_ad AFTER DELETE ON products BEGIN
  INSERT INTO products_fts(products_fts, rowid, name, model_code, category, brand)
  VALUES ('delete', old.id, old.name, old.model_code, old.category, old.brand);
END;

CREATE TRIGGER IF NOT EXISTS products_au AFTER UPDATE ON products BEGIN
  INSERT INTO products_fts(products_fts, rowid, name, model_code, category, brand)
  VALUES ('delete', old.id, old.name, old.model_code, old.category, old.brand);
  INSERT INTO products_fts(rowid, name, model_code, category, brand)
  VALUES (new.id, new.name, new.model_code, new.category, new.brand);
END;

CREATE TABLE IF NOT EXISTS customers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT NOT NULL,
  phone            TEXT UNIQUE,
  address          TEXT,
  customer_type    TEXT DEFAULT 'retail' CHECK(customer_type IN ('retail','wholesale')),
  rc               TEXT,
  nif              TEXT,
  nis              TEXT,
  art              TEXT,
  total_purchases  REAL DEFAULT 0,
  total_credit     REAL DEFAULT 0,
  store_credit     REAL DEFAULT 0,
  loyalty_points   INTEGER DEFAULT 0,
  created_at       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT NOT NULL,
  phone            TEXT,
  address          TEXT,
  total_purchases  REAL DEFAULT 0,
  total_debt       REAL DEFAULT 0,
  created_at       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shifts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  cashier_id      INTEGER NOT NULL,
  opened_at       TEXT NOT NULL,
  closed_at       TEXT,
  opening_cash    REAL NOT NULL DEFAULT 0,
  closing_cash    REAL,
  expected_cash   REAL,
  cash_difference REAL,
  status          TEXT DEFAULT 'open' CHECK(status IN ('open','closed')),
  FOREIGN KEY (cashier_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sales (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_number     TEXT UNIQUE NOT NULL,
  sale_date       TEXT NOT NULL,
  sale_time       TEXT NOT NULL,
  customer_id     INTEGER,
  shift_id        INTEGER,
  subtotal        REAL NOT NULL,
  discount_amount REAL DEFAULT 0,
  total_amount    REAL NOT NULL,
  amount_paid     REAL NOT NULL,
  change_amount   REAL DEFAULT 0,
  payment_method  TEXT NOT NULL,
  sale_mode       TEXT DEFAULT 'retail' CHECK(sale_mode IN ('retail','exchange')),
  cashier_id      INTEGER NOT NULL,
  notes           TEXT,
  created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (shift_id)    REFERENCES shifts(id),
  FOREIGN KEY (cashier_id)  REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS sale_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id     INTEGER NOT NULL,
  variant_id  INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  unit_price  REAL NOT NULL,
  cost_price  REAL DEFAULT 0,
  subtotal    REAL NOT NULL,
  FOREIGN KEY (sale_id)    REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE IF NOT EXISTS sale_payments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id    INTEGER NOT NULL,
  method     TEXT NOT NULL,
  amount     REAL NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sale_returns (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  return_number    TEXT UNIQUE NOT NULL,
  original_sale_id INTEGER NOT NULL,
  return_date      TEXT NOT NULL,
  reason           TEXT,
  total_refund     REAL NOT NULL,
  refund_method    TEXT NOT NULL CHECK(refund_method IN ('cash','store_credit')),
  processed_by     INTEGER NOT NULL,
  shift_id         INTEGER,
  created_at       TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (original_sale_id) REFERENCES sales(id),
  FOREIGN KEY (processed_by)     REFERENCES users(id),
  FOREIGN KEY (shift_id)         REFERENCES shifts(id)
);

CREATE TABLE IF NOT EXISTS wholesale_invoices (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number  TEXT UNIQUE NOT NULL,
  invoice_date    TEXT NOT NULL,
  customer_id     INTEGER,
  subtotal        REAL NOT NULL,
  discount_amount REAL DEFAULT 0,
  total_amount    REAL NOT NULL,
  amount_paid     REAL DEFAULT 0,
  status          TEXT DEFAULT 'proforma' CHECK(status IN ('proforma','validated','cancelled')),
  notes           TEXT,
  created_by      INTEGER NOT NULL,
  created_at      TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (created_by)  REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS wholesale_invoice_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id   INTEGER NOT NULL,
  product_id   INTEGER NOT NULL,
  variant_id   INTEGER NOT NULL,
  series_count REAL DEFAULT 0,
  quantity     INTEGER NOT NULL,
  unit_price   REAL NOT NULL,
  cost_price   REAL DEFAULT 0,
  subtotal     REAL NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES wholesale_invoices(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE IF NOT EXISTS wholesale_payments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id     INTEGER NOT NULL,
  amount         REAL NOT NULL,
  payment_date   TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  received_by    INTEGER NOT NULL,
  shift_id       INTEGER,
  FOREIGN KEY (invoice_id) REFERENCES wholesale_invoices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS orders (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_number     TEXT UNIQUE NOT NULL,
  status           TEXT NOT NULL CHECK(status IN ('new','preparing','shipped','delivered','returned','canceled')),
  customer_name    TEXT NOT NULL,
  customer_phone   TEXT NOT NULL,
  wilaya           TEXT NOT NULL,
  commune          TEXT NOT NULL,
  address          TEXT,
  delivery_company TEXT DEFAULT 'توصيل مباشر',
  delivery_type    TEXT DEFAULT 'home',
  tracking_code    TEXT,
  source           TEXT DEFAULT 'instagram',
  shipping_fee     REAL DEFAULT 0,
  shipping_paid_by TEXT DEFAULT 'customer',
  discount_amount  REAL DEFAULT 0,
  subtotal         REAL NOT NULL,
  total_amount     REAL NOT NULL,
  stock_reserved   INTEGER DEFAULT 1,
  notes            TEXT,
  created_at       TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    INTEGER NOT NULL,
  variant_id  INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  unit_price  REAL NOT NULL,
  cost_price  REAL DEFAULT 0,
  subtotal    REAL NOT NULL,
  FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE IF NOT EXISTS expenses (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  category       TEXT NOT NULL,
  amount         REAL NOT NULL CHECK(amount > 0),
  description    TEXT,
  payment_method TEXT DEFAULT 'cash',
  channel        TEXT DEFAULT 'global',
  expense_date   TEXT NOT NULL,
  shift_id       INTEGER,
  created_by     INTEGER NOT NULL,
  is_deleted     INTEGER DEFAULT 0,
  created_at     TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS debt_payments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  party_type     TEXT NOT NULL CHECK(party_type IN ('customer','supplier')),
  party_id       INTEGER NOT NULL,
  amount         REAL NOT NULL CHECK(amount > 0),
  payment_method TEXT DEFAULT 'cash',
  shift_id       INTEGER,
  received_by    INTEGER NOT NULL,
  created_at     TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  variant_id     INTEGER NOT NULL,
  movement_type  TEXT NOT NULL CHECK(movement_type IN ('in','out','adjustment','return')),
  quantity       INTEGER NOT NULL,
  reference_type TEXT NOT NULL,
  reference_id   INTEGER,
  notes          TEXT,
  created_by     INTEGER NOT NULL,
  created_at     TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE IF NOT EXISTS product_templates (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  name              TEXT NOT NULL,
  category          TEXT NOT NULL,
  gender            TEXT DEFAULT 'رجالي',
  default_sizes     TEXT NOT NULL,
  default_colors    TEXT NOT NULL,
  default_retail    REAL DEFAULT 3500,
  default_wholesale REAL DEFAULT 2600,
  default_cost      REAL DEFAULT 2000,
  image_path        TEXT,
  sort_order        INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS purchase_invoices (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_number TEXT UNIQUE NOT NULL,
  supplier_id    INTEGER NOT NULL,
  invoice_date   TEXT NOT NULL,
  total_amount   REAL NOT NULL,
  amount_paid    REAL DEFAULT 0,
  notes          TEXT,
  created_by     INTEGER NOT NULL,
  created_at     TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
  FOREIGN KEY (created_by)  REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL,
  variant_id  INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  unit_cost   REAL NOT NULL,
  subtotal    REAL NOT NULL,
  FOREIGN KEY (purchase_id) REFERENCES purchase_invoices(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id)  REFERENCES product_variants(id)
);

CREATE INDEX IF NOT EXISTS idx_variants_barcode ON product_variants(barcode);
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
`;
