import fs from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

type BindValue = string | number | bigint | null | Uint8Array;

export interface Stmt {
  run(...params: BindValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: BindValue[]): unknown;
  all(...params: BindValue[]): unknown[];
}

export interface DB {
  exec(sql: string): void;
  pragma(statement: string): void;
  prepare(sql: string): Stmt;
  transaction<T>(fn: () => T): () => T;
  close(): void;
}

const globalForDb = globalThis as unknown as { __revDb?: DB };

/**
 * Small synchronous SQLite wrapper on top of Node's built-in node:sqlite.
 * It keeps the statement API used across the app (prepare/run/get/all/transaction)
 * without any native addon build step.
 */
class SqliteDb implements DB {
  private raw: DatabaseSync;

  constructor(file: string) {
    this.raw = new DatabaseSync(file);
  }

  exec(sql: string) {
    this.raw.exec(sql);
  }

  pragma(statement: string) {
    this.raw.exec(`PRAGMA ${statement}`);
  }

  prepare(sql: string): Stmt {
    const statement = this.raw.prepare(sql);
    // node:sqlite returns null-prototype rows. Convert them to plain objects so they
    // can be passed from server components to client components and serialized.
    const plain = (row: unknown) => (row == null ? row : { ...(row as Record<string, unknown>) });
    return {
      run: (...params: BindValue[]) => statement.run(...params) as { changes: number | bigint; lastInsertRowid: number | bigint },
      get: (...params: BindValue[]) => plain(statement.get(...params)),
      all: (...params: BindValue[]) => statement.all(...params).map(plain),
    };
  }

  transaction<T>(fn: () => T): () => T {
    return () => {
      this.raw.exec("BEGIN IMMEDIATE");
      try {
        const result = fn();
        this.raw.exec("COMMIT");
        return result;
      } catch (error) {
        try {
          this.raw.exec("ROLLBACK");
        } catch {
          /* the transaction may already be closed */
        }
        throw error;
      }
    };
  }

  close() {
    this.raw.close();
  }
}

function dbFile(): string {
  const configured = process.env.DATABASE_PATH;
  const file = configured && configured.trim() ? configured : path.join(process.cwd(), "data", "app.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  recipient TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT,
  region TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON user_addresses(user_id);

CREATE TABLE IF NOT EXISTS service_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER REFERENCES service_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT,
  description TEXT,
  image_url TEXT,
  price_pesewas INTEGER NOT NULL DEFAULT 0,
  pricing_type TEXT NOT NULL DEFAULT 'quote' CHECK (pricing_type IN ('fixed','from','quote')),
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  service_area TEXT,
  allow_online_payment INTEGER NOT NULL DEFAULT 1,
  allow_pay_after INTEGER NOT NULL DEFAULT 1,
  featured INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_services_category ON services(category_id);

CREATE TABLE IF NOT EXISTS appointment_availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  weekday INTEGER NOT NULL UNIQUE CHECK (weekday BETWEEN 0 AND 6),
  open_time TEXT NOT NULL DEFAULT '08:00',
  close_time TEXT NOT NULL DEFAULT '17:00',
  slot_minutes INTEGER NOT NULL DEFAULT 60,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS service_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  address TEXT NOT NULL,
  notes TEXT,
  preferred_date TEXT NOT NULL,
  preferred_time TEXT NOT NULL,
  payment_preference TEXT NOT NULL DEFAULT 'after' CHECK (payment_preference IN ('online','after')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','assigned','in_progress','completed','cancelled','rejected')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','partially_paid','paid','failed','refunded')),
  final_amount_pesewas INTEGER,
  admin_notes TEXT,
  assigned_to TEXT,
  cancellation_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON service_bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_date ON service_bookings(preferred_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON service_bookings(status);

CREATE TABLE IF NOT EXISTS booking_attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES service_bookings(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attachments_booking ON booking_attachments(booking_id);

CREATE TABLE IF NOT EXISTS product_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER REFERENCES product_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL UNIQUE,
  brand TEXT,
  description TEXT,
  specs TEXT,
  price_pesewas INTEGER NOT NULL CHECK (price_pesewas >= 0),
  discount_pesewas INTEGER NOT NULL DEFAULT 0 CHECK (discount_pesewas >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  featured INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  weight_g INTEGER,
  delivery_available INTEGER NOT NULL DEFAULT 1,
  collection_available INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

CREATE TABLE IF NOT EXISTS product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (cart_id, product_id)
);

CREATE TABLE IF NOT EXISTS wishlists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS delivery_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  fee_pesewas INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS collection_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  fulfilment TEXT NOT NULL CHECK (fulfilment IN ('delivery','collection')),
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','paid','processing','ready_for_collection','dispatched','out_for_delivery','completed','cancelled','refunded')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','partially_paid','paid','failed','refunded')),
  subtotal_pesewas INTEGER NOT NULL,
  discount_pesewas INTEGER NOT NULL DEFAULT 0,
  delivery_fee_pesewas INTEGER NOT NULL DEFAULT 0,
  total_pesewas INTEGER NOT NULL,
  delivery_address TEXT,
  delivery_instructions TEXT,
  delivery_location_id INTEGER REFERENCES delivery_locations(id),
  collection_location_id INTEGER REFERENCES collection_locations(id),
  admin_notes TEXT,
  cancelled_reason TEXT,
  stock_restored INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL,
  unit_price_pesewas INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  line_total_pesewas INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  change INTEGER NOT NULL,
  reason TEXT NOT NULL,
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_movements(product_id);

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL DEFAULT 'paystack',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('order','booking')),
  order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  booking_id INTEGER REFERENCES service_bookings(id) ON DELETE SET NULL,
  amount_pesewas INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'GHS',
  channel TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','success','failed','abandoned','refunded')),
  gateway_status TEXT,
  gateway_response TEXT,
  access_code TEXT,
  authorization_url TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);

CREATE TABLE IF NOT EXISTS payment_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL UNIQUE,
  reference TEXT,
  payload TEXT NOT NULL,
  processed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS refunds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id INTEGER NOT NULL REFERENCES payments(id),
  amount_pesewas INTEGER NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  processed_at TEXT
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT,
  link TEXT,
  type TEXT NOT NULL DEFAULT 'general',
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('service','product')),
  service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  booking_id INTEGER REFERENCES service_bookings(id) ON DELETE CASCADE,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
  admin_response TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_booking ON reviews(booking_id) WHERE booking_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_product_user ON reviews(user_id, product_id) WHERE product_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS contact_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;

const DEFAULT_SETTINGS: Record<string, string> = {
  business_name: "Revelation Electricals",
  tagline: "Powering Your World, One Connection at a Time.",
  hero_headline: "Powering Your World, One Connection at a Time.",
  hero_subtext:
    "Reliable electrical installations, repairs and quality electrical appliances you can trust.",
  contact_email: "workwithpassion7@gmail.com",
  contact_phone: "+233 244 929 515",
  whatsapp_number: "233244929515",
  address: "Accra / Takoradi",
  motto: "Work with passion",
  operating_hours: "Monday to Saturday, 8:00am to 5:00pm",
  map_embed_url: "",
  facebook_url: "",
  instagram_url: "",
  about_mission:
    "To deliver safe, reliable and fairly priced electrical services and appliances to every home and business we serve.",
  about_vision:
    "To be the electrical partner Ghanaian households and businesses trust first, for work that is done right the first time.",
  about_values: "Safety first|Honest pricing|Skilled workmanship|Punctual service|Customer respect",
  about_intro:
    "Revelation Electricals is an electrical services and appliance business in Accra and Takoradi. We install, maintain and repair electrical systems for homes, businesses and industry, and we supply quality electrical appliances and accessories. Our motto is: Work with passion.",
  currency: "GHS",
  appointment_note: "Bookings are confirmed by our team after we check the schedule.",
  delivery_note: "Delivery fees depend on your area. You will see the exact fee at checkout.",
  collection_note: "Collect your order from our shop once we mark it ready.",
  online_payments_enabled: "1",
  pay_after_service_enabled: "1",
  low_stock_alert: "1",
  announcements_enabled: "1",
};

const SEED_SERVICE_CATEGORIES: Array<[string, string, string, string, number]> = [
  ["Installations", "installations", "New wiring, fittings and full electrical installations.", "install", 1],
  ["Repairs", "repairs", "Fault finding and repair of electrical faults.", "wrench", 2],
  ["Lighting", "lighting", "Indoor, outdoor and security lighting.", "bulb", 3],
  ["Maintenance", "maintenance", "Scheduled checks and preventive maintenance.", "shield", 4],
  ["Air Conditioning", "air-conditioning", "Supply, installation and servicing of air conditioners.", "wind", 5],
  ["Generators & Inverters", "generators-inverters", "Generator, inverter and solar power systems.", "battery", 6],
  ["General Services", "general-services", "Day-to-day electrical work for homes, shops and offices.", "wrench", 0],
  ["Commercial", "commercial", "Electrical work for shops, offices and industrial sites.", "building", 7],
  ["Residential", "residential", "Electrical work for homes and apartments.", "home", 8],
];

const SEED_SERVICES: Array<{
  name: string;
  slug: string;
  category: string;
  summary: string;
  description: string;
  price: number;
  pricing: "fixed" | "from" | "quote";
  duration: number;
  featured?: boolean;
}> = [
  {
    name: "Home Electrical Installation",
    slug: "home-electrical-installation",
    category: "installations",
    summary: "Complete wiring and fittings for a new home or a full renovation.",
    description:
      "Our team plans and installs your home wiring, distribution board, sockets and switches to current safety standards. We test every circuit before handover and give you a written summary of the work.",
    price: 120000,
    pricing: "from",
    duration: 480,
    featured: true,
  },
  {
    name: "Electrical Fault Diagnosis",
    slug: "electrical-fault-diagnosis",
    category: "repairs",
    summary: "Find the cause of tripping, power loss or flickering lights.",
    description:
      "We use test equipment to trace faults safely: tripping breakers, dead sockets, burning smells, partial power loss and voltage problems. You get a clear explanation and a price before we do any repair.",
    price: 25000,
    pricing: "from",
    duration: 90,
    featured: true,
  },
  {
    name: "Socket and Switch Replacement",
    slug: "socket-and-switch-replacement",
    category: "repairs",
    summary: "Replace damaged sockets, switches and fittings safely.",
    description:
      "We replace damaged or outdated sockets, switches and outlets with quality fittings. Price covers labour for a single point; extra points are quoted on site.",
    price: 12000,
    pricing: "from",
    duration: 60,
  },
  {
    name: "Lighting Installation",
    slug: "lighting-installation",
    category: "lighting",
    summary: "Indoor, outdoor and security lighting installed and tested.",
    description:
      "Ceiling lights, chandeliers, LED panels, floodlights, garden lights and security lights. We supply or install your own fittings, and we make sure the circuit can carry the load.",
    price: 18000,
    pricing: "from",
    duration: 120,
    featured: true,
  },
  {
    name: "Distribution Board Installation",
    slug: "distribution-board-installation",
    category: "installations",
    summary: "A safe, labelled consumer unit with proper circuit protection.",
    description:
      "We install or replace distribution boards with correctly rated breakers, earth leakage protection and clear circuit labelling. Includes testing and certification notes.",
    price: 95000,
    pricing: "from",
    duration: 240,
  },
  {
    name: "Electrical Maintenance Visit",
    slug: "electrical-maintenance-visit",
    category: "maintenance",
    summary: "A scheduled safety check of your wiring, boards and fittings.",
    description:
      "Our technician checks earthing, breaker ratings, loose connections, outlet condition and load balance. You get a short written report and advice on any urgent repairs.",
    price: 20000,
    pricing: "fixed",
    duration: 90,
  },
  {
    name: "Air Conditioner Installation",
    slug: "air-conditioner-installation",
    category: "air-conditioning",
    summary: "Split unit installation with a dedicated circuit and proper drainage.",
    description:
      "We mount and connect split air conditioners, run the dedicated circuit, set the drainage and test the unit. Includes a short walkthrough of the remote and care tips.",
    price: 65000,
    pricing: "from",
    duration: 180,
    featured: true,
  },
  {
    name: "Generator Installation and Changeover",
    slug: "generator-installation-changeover",
    category: "generators-inverters",
    summary: "Safe generator connection with a changeover switch.",
    description:
      "We install your generator with a changeover switch so mains and generator supply never meet. Includes cable sizing, earthing and a test run of the connected load.",
    price: 130000,
    pricing: "from",
    duration: 300,
  },
  {
    name: "Inverter and Solar Installation",
    slug: "inverter-solar-installation",
    category: "generators-inverters",
    summary: "Backup power and solar systems sized to your real load.",
    description:
      "We calculate your load, then install inverter, battery and solar panels with proper protection. You get a system that matches your budget and your appliances.",
    price: 180000,
    pricing: "from",
    duration: 420,
    featured: true,
  },
  {
    name: "Commercial Electrical Services",
    slug: "commercial-electrical-services",
    category: "commercial",
    summary: "Electrical work for shops, offices and small factories.",
    description:
      "Three-phase work, shop fit-outs, office lighting, machine connections and scheduled maintenance with minimal disruption to your business day.",
    price: 0,
    pricing: "quote",
    duration: 240,
  },
  {
    name: "Residential Electrical Services",
    slug: "residential-electrical-services",
    category: "residential",
    summary: "General electrical work for homes and apartments.",
    description:
      "From a single faulty socket to a full house rewire, we handle residential work with care and clean up after the job.",
    price: 15000,
    pricing: "from",
    duration: 90,
  },
  {
    name: "General Electrical Services",
    slug: "general-electrical-services",
    category: "general-services",
    summary: "Everyday electrical work for homes, shops and offices.",
    description:
      "Small jobs and general electrical work: extra sockets, faulty switches, wiring repairs, fittings and small installations. Tell us what you need and we will give you a clear price before we start.",
    price: 15000,
    pricing: "from",
    duration: 90,
    featured: true,
  },
  {
    name: "Industrial Electrical Services",
    slug: "industrial-electrical-services",
    category: "commercial",
    summary: "Three-phase power, machine wiring and plant maintenance.",
    description:
      "Electrical work for workshops, factories and plant: three-phase distribution, motor and machine connections, panel work and planned maintenance. We quote after we inspect the site.",
    price: 0,
    pricing: "quote",
    duration: 360,
  },
  {
    name: "Satellite Installation (Multi TV/DSTV)",
    slug: "satellite-installation-multi-tv-dstv",
    category: "installations",
    summary: "Satellite dish, decoder and aerial installation with a clear signal.",
    description:
      "We mount the dish, run the cable neatly and tune the decoder so you get a stable picture. Works with Multi TV and DSTV, including extra television points in the same building.",
    price: 20000,
    pricing: "from",
    duration: 120,
  },
  {
    name: "Electrical Safety Inspection",
    slug: "electrical-safety-inspection",
    category: "maintenance",
    summary: "A full check of your installation for safety problems.",
    description:
      "A detailed inspection of earthing, protection devices, wiring condition and outlets, with a written report. Good for new tenants, landlords and property sales.",
    price: 45000,
    pricing: "fixed",
    duration: 150,
  },
];

const SEED_PRODUCT_CATEGORIES = [
  "Refrigerators & Freezers",
  "Televisions",
  "Air Conditioners",
  "Washing Machines",
  "Microwaves",
  "Fans",
  "Generators",
  "Inverters & Solar",
  "Electrical Cables",
  "Switches & Sockets",
  "Lighting",
  "Electrical Accessories",
];

const SEED_PRODUCTS: Array<{
  name: string;
  slug: string;
  sku: string;
  category: string;
  brand: string;
  price: number;
  discount: number;
  stock: number;
  featured?: boolean;
  image: string;
  description: string;
  specs: string;
}> = [
  {
    name: "Midea 320L Double Door Refrigerator",
    slug: "midea-320l-double-door-refrigerator",
    sku: "REF-MID-320",
    category: "Refrigerators & Freezers",
    brand: "Midea",
    price: 385000,
    discount: 0,
    stock: 6,
    featured: true,
    image: "/images/product-refrigerator.jpg",
    description:
      "A frost-free double door refrigerator with a large vegetable drawer and adjustable shelves. Runs quietly and suits a family kitchen.",
    specs: "Capacity: 320L|Frost free: Yes|Energy class: A+|Warranty: 12 months",
  },
  {
    name: 'Hisense 43" Smart LED Television',
    slug: "hisense-43-smart-led-television",
    sku: "TV-HIS-43S",
    category: "Televisions",
    brand: "Hisense",
    price: 265000,
    discount: 235000,
    stock: 9,
    featured: true,
    image: "/images/product-television.jpg",
    description:
      "Full HD smart television with built-in streaming apps, two HDMI ports and a slim bezel. Wall bracket sold separately.",
    specs: 'Screen: 43"|Resolution: 1920 x 1080|Smart: Yes|Warranty: 12 months',
  },
  {
    name: "Nasco 1.5HP Split Air Conditioner",
    slug: "nasco-1-5hp-split-air-conditioner",
    sku: "AC-NAS-15",
    category: "Air Conditioners",
    brand: "Nasco",
    price: 420000,
    discount: 0,
    stock: 4,
    featured: true,
    image: "/images/product-air-conditioner.jpg",
    description:
      "A 1.5HP split unit with copper condenser and a low-noise indoor unit. Installation is available as a separate service booking.",
    specs: "Capacity: 1.5HP|Type: Split|Refrigerant: R410A|Warranty: 12 months",
  },
  {
    name: "Washking 7kg Front Load Washing Machine",
    slug: "washking-7kg-front-load-washing-machine",
    sku: "WSH-WK-7",
    category: "Washing Machines",
    brand: "Washking",
    price: 230000,
    discount: 0,
    stock: 3,
    image: "/images/product-washing-machine.jpg",
    description:
      "A 7kg front load washer with quick wash and delicate cycles. Fits a standard kitchen or utility space.",
    specs: "Capacity: 7kg|Type: Front load|Spin speed: 1000 rpm|Warranty: 12 months",
  },
  {
    name: "Firman 2.5kVA Petrol Generator",
    slug: "firman-2-5kva-petrol-generator",
    sku: "GEN-FIR-25",
    category: "Generators",
    brand: "Firman",
    price: 310000,
    discount: 0,
    stock: 5,
    featured: true,
    image: "/images/product-generator.jpg",
    description:
      "A portable petrol generator for home backup. Electric start, low oil shutdown and a fuel gauge. Changeover installation can be booked as a service.",
    specs: "Power: 2.5kVA|Fuel: Petrol|Start: Electric|Warranty: 6 months",
  },
  {
    name: "Luminous 1.5kVA Inverter with 200Ah Battery",
    slug: "luminous-1-5kva-inverter-200ah-battery",
    sku: "INV-LUM-15",
    category: "Inverters & Solar",
    brand: "Luminous",
    price: 540000,
    discount: 510000,
    stock: 3,
    image: "/images/product-inverter.jpg",
    description:
      "A backup power set with pure sine wave output for sensitive appliances. Suitable for lights, fans, television and a fridge.",
    specs: "Inverter: 1.5kVA|Battery: 200Ah|Output: Pure sine wave|Warranty: 12 months",
  },
];

function seed(db: DB) {
  const insertSetting = db.prepare("INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)");
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insertSetting.run(key, value);

    const catCount = (db.prepare("SELECT COUNT(*) AS c FROM service_categories").get() as { c: number }).c;
    if (catCount === 0) {
      const insCat = db.prepare(
        "INSERT INTO service_categories (name, slug, description, icon, sort_order) VALUES (?, ?, ?, ?, ?)"
      );
      for (const c of SEED_SERVICE_CATEGORIES) insCat.run(c[0], c[1], c[2], c[3], c[4]);
    }

    const svcCount = (db.prepare("SELECT COUNT(*) AS c FROM services").get() as { c: number }).c;
    if (svcCount === 0) {
      const catId = db.prepare("SELECT id FROM service_categories WHERE slug = ?");
      const insSvc = db.prepare(
        `INSERT INTO services (category_id, name, slug, summary, description, price_pesewas, pricing_type, duration_minutes, featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of SEED_SERVICES) {
        const cat = catId.get(s.category) as { id: number } | undefined;
        insSvc.run(
          cat?.id ?? null,
          s.name,
          s.slug,
          s.summary,
          s.description,
          s.price,
          s.pricing,
          s.duration,
          s.featured ? 1 : 0
        );
      }
    }

    const pcatCount = (db.prepare("SELECT COUNT(*) AS c FROM product_categories").get() as { c: number }).c;
    if (pcatCount === 0) {
      const ins = db.prepare("INSERT INTO product_categories (name, slug, sort_order) VALUES (?, ?, ?)");
      SEED_PRODUCT_CATEGORIES.forEach((name, i) => {
        ins.run(name, slugify(name), i + 1);
      });
    }

    const prodCount = (db.prepare("SELECT COUNT(*) AS c FROM products").get() as { c: number }).c;
    if (prodCount === 0) {
      const catId = db.prepare("SELECT id FROM product_categories WHERE name = ?");
      const insProd = db.prepare(
        `INSERT INTO products (category_id, name, slug, sku, brand, description, specs, price_pesewas, discount_pesewas, stock, featured, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const p of SEED_PRODUCTS) {
        const cat = catId.get(p.category) as { id: number } | undefined;
        insProd.run(
          cat?.id ?? null,
          p.name,
          p.slug,
          p.sku,
          p.brand,
          p.description,
          p.specs,
          p.price,
          p.discount,
          p.stock,
          p.featured ? 1 : 0,
          p.image
        );
      }
    }

    const availCount = (db.prepare("SELECT COUNT(*) AS c FROM appointment_availability").get() as { c: number }).c;
    if (availCount === 0) {
      const ins = db.prepare(
        "INSERT INTO appointment_availability (weekday, open_time, close_time, slot_minutes, active) VALUES (?, ?, ?, ?, ?)"
      );
      for (let day = 0; day < 7; day++) ins.run(day, "08:00", "17:00", 60, day === 0 ? 0 : 1);
    }

    const dlCount = (db.prepare("SELECT COUNT(*) AS c FROM delivery_locations").get() as { c: number }).c;
    if (dlCount === 0) {
      const ins = db.prepare(
        "INSERT INTO delivery_locations (name, fee_pesewas, active, sort_order) VALUES (?, ?, 1, ?)"
      );
      ins.run("Takoradi central", 4000, 1);
      ins.run("Takoradi suburbs", 7000, 2);
      ins.run("Outside Takoradi", 12000, 3);
    }

    const clCount = (db.prepare("SELECT COUNT(*) AS c FROM collection_locations").get() as { c: number }).c;
    if (clCount === 0) {
      db.prepare("INSERT INTO collection_locations (name, address, active) VALUES (?, ?, 1)").run(
        "Revelation Electricals shop",
        "Accra / Takoradi"
      );
    }

    const faqCount = (db.prepare("SELECT COUNT(*) AS c FROM faqs").get() as { c: number }).c;
    if (faqCount === 0) {
      const ins = db.prepare("INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)");
      const items: Array<[string, string]> = [
        [
          "How soon can a technician come?",
          "Most bookings are confirmed within one business day. Urgent faults are handled as quickly as our schedule allows.",
        ],
        [
          "Do I pay before or after the service?",
          "You choose. You can pay online with Mobile Money or a card, or pay after the technician completes the work.",
        ],
        [
          "Do you deliver appliances?",
          "Yes. We deliver within our service areas for a fee shown at checkout, or you can collect from our shop.",
        ],
        [
          "Are your products under warranty?",
          "Every appliance we sell carries the manufacturer's warranty. Keep your receipt and the product card.",
        ],
        [
          "Can I book a service without an account?",
          "You need an account so you can track the booking and keep your service history in one place.",
        ],
      ];
      items.forEach((f, i) => ins.run(f[0], f[1], i + 1));
    }
  });
  tx();
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD when none exists yet. */
function ensureEnvAdmin(db: DB) {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) return;
  const admin = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get() as { c: number };
  if (admin.c > 0) return;
  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: number } | undefined;
  if (exists) {
    db.prepare("UPDATE users SET role = 'admin', password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      hashPasswordValue(password),
      exists.id
    );
    return;
  }
  db.prepare("INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, 'Administrator', 'admin')").run(
    email,
    hashPasswordValue(password)
  );
}

function hashPasswordValue(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
}

export function getDb(): DB {
  if (globalForDb.__revDb) return globalForDb.__revDb;
  const db = new SqliteDb(dbFile());
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.exec(SCHEMA);
  const applied = db.prepare("SELECT COUNT(*) AS c FROM migrations").get() as { c: number };
  if (applied.c === 0) db.prepare("INSERT INTO migrations (id) VALUES (?)").run("0001_initial_schema");
  seed(db);
  ensureEnvAdmin(db);
  globalForDb.__revDb = db;
  return db;
}

export function nextReference(prefix: string): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 12);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}
