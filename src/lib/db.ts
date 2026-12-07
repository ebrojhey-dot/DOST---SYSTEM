import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type UserRole = 'customer' | 'admin'
export type OrderStatus =
  | 'submitted'
  | 'confirmed'
  | 'packing'
  | 'dispatched'
  | 'delivered'
  | 'cancelled'

export type ProductCategory =
  | 'Pantry & Snacks'
  | 'Coffee & Cacao'
  | 'Crafts & Home'
  | 'Wellness'
  | 'Gifts & Bundles'

export interface UserRecord {
  id: number
  name: string
  email: string
  role: UserRole
  createdAt: string
}

export interface VendorRecord {
  id: number
  name: string
  province: string
  status: 'pending' | 'active' | 'suspended'
}

export interface HubRecord {
  id: number
  name: string
  province: string
  region: string
  status: 'active' | 'inactive'
}

export interface ProductRecord {
  id: number
  name: string
  sku: string
  vendorId: number
  vendor: string
  province: string
  category: ProductCategory
  price: number
  description: string
  image: string | null
  safetyReviewed: boolean
  packagingReviewed: boolean
  labelReviewed: boolean
  status: 'pending' | 'approved' | 'retired'
}

export interface OrderRecord {
  id: number
  reference: string
  customerId: number
  customerName: string
  email: string
  destination: string
  productId: number
  productName: string
  productCategory: string
  quantity: number
  unitPrice: number
  suggestedHubId: number | null
  suggestedHubName: string | null
  assignedHubId: number | null
  assignedHubName: string | null
  trackingReference: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

export interface AccountSummary extends UserRecord {
  orderCount: number
  totalSpent: number
  lastOrderAt: string | null
}

const DATA_DIR = path.join(process.cwd(), 'data')
const DB_PATH = path.join(DATA_DIR, 'onestore.db')

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':')
  if (!salt || !keyHex) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(keyHex, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

declare global {
  var __onestoreDb: DatabaseSync | undefined
}

function initializeDatabase(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      province TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'suspended')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hubs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      province TEXT NOT NULL,
      region TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT NOT NULL UNIQUE,
      vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE RESTRICT,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      description TEXT NOT NULL,
      image TEXT,
      safety_reviewed INTEGER NOT NULL DEFAULT 0,
      packaging_reviewed INTEGER NOT NULL DEFAULT 0,
      label_reviewed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'retired')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hub_stock (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      hub_id INTEGER NOT NULL REFERENCES hubs(id) ON DELETE CASCADE,
      available INTEGER NOT NULL DEFAULT 0,
      UNIQUE(product_id, hub_id)
    );

    CREATE TABLE IF NOT EXISTS order_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      destination TEXT NOT NULL,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      suggested_hub_id INTEGER REFERENCES hubs(id) ON DELETE SET NULL,
      assigned_hub_id INTEGER REFERENCES hubs(id) ON DELETE SET NULL,
      tracking_reference TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  seedIfEmpty(db)
}

function seedIfEmpty(db: DatabaseSync) {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }
  if (userCount.count === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    )
    insertUser.run('DOST System Admin', 'admin@onestore.ph', hashPassword('Admin123456!'), 'admin')
    insertUser.run('Juan Dela Cruz', 'juan@example.ph', hashPassword('Customer123456!'), 'customer')
  }

  const vendorCount = db.prepare('SELECT COUNT(*) as count FROM vendors').get() as { count: number }
  if (vendorCount.count === 0) {
    const insertVendor = db.prepare(
      'INSERT INTO vendors (name, province, status) VALUES (?, ?, ?)',
    )
    const v1 = Number(insertVendor.run('Cordillera Highland Roasters', 'Benguet', 'active').lastInsertRowid)
    const v2 = Number(insertVendor.run('Davao Cacao Collective', 'Davao del Sur', 'active').lastInsertRowid)
    const v3 = Number(insertVendor.run('Bicol Heritage Food Crafts', 'Albay', 'active').lastInsertRowid)
    const v4 = Number(insertVendor.run('Iloilo Hablon Weavers Guild', 'Iloilo', 'active').lastInsertRowid)
    const v5 = Number(insertVendor.run('Palawan Botanicals Co-op', 'Palawan', 'active').lastInsertRowid)

    const insertHub = db.prepare(
      'INSERT INTO hubs (name, province, region, status) VALUES (?, ?, ?, ?)',
    )
    const h1 = Number(insertHub.run('DOST-NCR Taguig Fulfillment Hub', 'Metro Manila', 'NCR', 'active').lastInsertRowid)
    const h2 = Number(insertHub.run('DOST-IV-A Los Banos Hub', 'Laguna', 'CALABARZON', 'active').lastInsertRowid)
    const h3 = Number(insertHub.run('DOST-VII Cebu Regional Hub', 'Cebu', 'Central Visayas', 'active').lastInsertRowid)
    const h4 = Number(insertHub.run('DOST-XI Davao Mindanao Hub', 'Davao del Sur', 'Davao Region', 'active').lastInsertRowid)

    const insertProduct = db.prepare(`
      INSERT INTO products (
        name, sku, vendor_id, category, price, description, image,
        safety_reviewed, packaging_reviewed, label_reviewed, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 'approved')
    `)

    const p1 = Number(
      insertProduct.run(
        'Benguet Single-Origin Arabica (250g)',
        'OS-COF-001',
        v1,
        'Coffee & Cacao',
        345,
        'Medium-roast highland Arabica beans grown by smallholder farmers in Atok, Benguet. Notes of caramel, citrus, and roasted cacao.',
        null,
      ).lastInsertRowid,
    )
    const p2 = Number(
      insertProduct.run(
        'Davao Artisanal Tablea Rounds (200g)',
        'OS-CAC-002',
        v2,
        'Coffee & Cacao',
        260,
        '100% pure heirloom Davao cacao nibs stone-ground into rich sikwate rounds with zero added sugar or preservatives.',
        null,
      ).lastInsertRowid,
    )
    const p3 = Number(
      insertProduct.run(
        'Crispy Pili Nuts with Sea Salt & Honey',
        'OS-SNK-003',
        v3,
        'Pantry & Snacks',
        320,
        'Slow-roasted Bicol pili kernels glazed in wildflower honey and flaky sea salt. Sealed in moisture-barrier pouches.',
        null,
      ).lastInsertRowid,
    )
    const p4 = Number(
      insertProduct.run(
        'Handwoven Miagao Hablon Table Runner',
        'OS-CRF-004',
        v4,
        'Crafts & Home',
        890,
        'Loom-woven cotton and piña-blend table runner crafted by Iloilo heritage weavers using traditional geometric patterns.',
        null,
      ).lastInsertRowid,
    )
    const p5 = Number(
      insertProduct.run(
        'Cold-Pressed Virgin Coconut Oil (250ml)',
        'OS-WLN-005',
        v5,
        'Wellness',
        295,
        'DOST-assisted centrifuge-extracted virgin coconut oil suitable for culinary use, skin hydration, and hair care.',
        null,
      ).lastInsertRowid,
    )
    const p6 = Number(
      insertProduct.run(
        'Philippine Regional Merienda Gift Box',
        'OS-GFT-006',
        v3,
        'Gifts & Bundles',
        1150,
        'Curated MSME tasting set featuring Benguet drip coffee, Davao tablea, honey-glazed pili nuts, and local calamansi marmalade.',
        null,
      ).lastInsertRowid,
    )

    const insertStock = db.prepare(
      'INSERT INTO hub_stock (product_id, hub_id, available) VALUES (?, ?, ?)',
    )
    for (const [pid, hid, qty] of [
      [p1, h1, 45],
      [p1, h2, 30],
      [p2, h4, 60],
      [p2, h1, 25],
      [p3, h2, 50],
      [p3, h1, 40],
      [p4, h3, 20],
      [p4, h1, 15],
      [p5, h1, 55],
      [p5, h3, 35],
      [p6, h1, 25],
      [p6, h2, 20],
    ]) {
      insertStock.run(pid, hid, qty)
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__onestoreDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true })
    }
    const db = new DatabaseSync(DB_PATH)
    initializeDatabase(db)
    globalThis.__onestoreDb = db
  }
  return globalThis.__onestoreDb
}

export function getApprovedProducts(): ProductRecord[] {
  const db = getDb()
  const rows = db
    .prepare(`
      SELECT
        p.id, p.name, p.sku, p.vendor_id as vendorId, v.name as vendor, v.province,
        p.category, p.price, p.description, p.image,
        p.safety_reviewed as safetyReviewed, p.packaging_reviewed as packagingReviewed,
        p.label_reviewed as labelReviewed, p.status
      FROM products p
      JOIN vendors v ON v.id = p.vendor_id
      WHERE p.status = 'approved' AND v.status = 'active'
      ORDER BY p.name ASC
    `)
    .all() as Array<Record<string, unknown>>

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    sku: String(r.sku),
    vendorId: Number(r.vendorId),
    vendor: String(r.vendor),
    province: String(r.province),
    category: r.category as ProductCategory,
    price: Number(r.price),
    description: String(r.description),
    image: r.image ? String(r.image) : null,
    safetyReviewed: Boolean(r.safetyReviewed),
    packagingReviewed: Boolean(r.packagingReviewed),
    labelReviewed: Boolean(r.labelReviewed),
    status: r.status as ProductRecord['status'],
  }))
}

export function getAllProducts(): ProductRecord[] {
  const db = getDb()
  const rows = db
    .prepare(`
      SELECT
        p.id, p.name, p.sku, p.vendor_id as vendorId, v.name as vendor, v.province,
        p.category, p.price, p.description, p.image,
        p.safety_reviewed as safetyReviewed, p.packaging_reviewed as packagingReviewed,
        p.label_reviewed as labelReviewed, p.status
      FROM products p
      JOIN vendors v ON v.id = p.vendor_id
      ORDER BY p.created_at DESC, p.id DESC
    `)
    .all() as Array<Record<string, unknown>>

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    sku: String(r.sku),
    vendorId: Number(r.vendorId),
    vendor: String(r.vendor),
    province: String(r.province),
    category: r.category as ProductCategory,
    price: Number(r.price),
    description: String(r.description),
    image: r.image ? String(r.image) : null,
    safetyReviewed: Boolean(r.safetyReviewed),
    packagingReviewed: Boolean(r.packagingReviewed),
    labelReviewed: Boolean(r.labelReviewed),
    status: r.status as ProductRecord['status'],
  }))
}

export function getActiveHubs(): HubRecord[] {
  const db = getDb()
  const rows = db
    .prepare("SELECT id, name, province, region, status FROM hubs WHERE status = 'active' ORDER BY name ASC")
    .all() as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    province: String(r.province),
    region: String(r.region),
    status: r.status as HubRecord['status'],
  }))
}

export function getActiveVendorCount(): number {
  const db = getDb()
  const row = db
    .prepare("SELECT COUNT(*) as count FROM vendors WHERE status = 'active'")
    .get() as { count: number }
  return Number(row.count)
}

export function getAllVendors(): VendorRecord[] {
  const db = getDb()
  const rows = db
    .prepare('SELECT id, name, province, status FROM vendors ORDER BY name ASC')
    .all() as Array<Record<string, unknown>>
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    province: String(r.province),
    status: r.status as VendorRecord['status'],
  }))
}

function mapOrderRow(r: Record<string, unknown>): OrderRecord {
  return {
    id: Number(r.id),
    reference: String(r.reference),
    customerId: Number(r.customerId),
    customerName: String(r.customerName),
    email: String(r.email),
    destination: String(r.destination),
    productId: Number(r.productId),
    productName: String(r.productName),
    productCategory: String(r.productCategory),
    quantity: Number(r.quantity),
    unitPrice: Number(r.unitPrice),
    suggestedHubId: r.suggestedHubId != null ? Number(r.suggestedHubId) : null,
    suggestedHubName: r.suggestedHubName ? String(r.suggestedHubName) : null,
    assignedHubId: r.assignedHubId != null ? Number(r.assignedHubId) : null,
    assignedHubName: r.assignedHubName ? String(r.assignedHubName) : null,
    trackingReference: String(r.trackingReference ?? ''),
    status: r.status as OrderStatus,
    createdAt: String(r.createdAt),
    updatedAt: String(r.updatedAt),
  }
}

const ORDER_SELECT = `
  SELECT
    o.id,
    o.reference,
    o.customer_id as customerId,
    u.name as customerName,
    o.email,
    o.destination,
    o.product_id as productId,
    p.name as productName,
    p.category as productCategory,
    o.quantity,
    o.unit_price as unitPrice,
    o.suggested_hub_id as suggestedHubId,
    sh.name as suggestedHubName,
    o.assigned_hub_id as assignedHubId,
    ah.name as assignedHubName,
    o.tracking_reference as trackingReference,
    o.status,
    o.created_at as createdAt,
    o.updated_at as updatedAt
  FROM order_requests o
  JOIN users u ON u.id = o.customer_id
  JOIN products p ON p.id = o.product_id
  LEFT JOIN hubs sh ON sh.id = o.suggested_hub_id
  LEFT JOIN hubs ah ON ah.id = o.assigned_hub_id
`

export function getCustomerOrders(customerId: number): OrderRecord[] {
  const db = getDb()
  const rows = db
    .prepare(`${ORDER_SELECT} WHERE o.customer_id = ? ORDER BY o.created_at DESC, o.id DESC`)
    .all(customerId) as Array<Record<string, unknown>>
  return rows.map(mapOrderRow)
}

export function getAllOrders(): OrderRecord[] {
  const db = getDb()
  const rows = db
    .prepare(`${ORDER_SELECT} ORDER BY o.created_at DESC, o.id DESC`)
    .all() as Array<Record<string, unknown>>
  return rows.map(mapOrderRow)
}

export function getAllAccounts(): AccountSummary[] {
  const db = getDb()
  const rows = db
    .prepare(`
      SELECT
        u.id,
        u.name,
        u.email,
        u.role,
        u.created_at as createdAt,
        COUNT(o.id) as orderCount,
        COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.quantity * o.unit_price ELSE 0 END), 0) as totalSpent,
        MAX(o.created_at) as lastOrderAt
      FROM users u
      LEFT JOIN order_requests o ON o.customer_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC, u.id DESC
    `)
    .all() as Array<Record<string, unknown>>

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    email: String(r.email),
    role: r.role as UserRole,
    createdAt: String(r.createdAt),
    orderCount: Number(r.orderCount),
    totalSpent: Number(r.totalSpent),
    lastOrderAt: r.lastOrderAt ? String(r.lastOrderAt) : null,
  }))
}

export function createOrderRequest(input: {
  customerId: number
  email: string
  productId: number
  destination: string
  quantity: number
}): OrderRecord {
  const db = getDb()
  const product = db
    .prepare(`
      SELECT p.id, p.price, p.status, v.status as vendorStatus
      FROM products p
      JOIN vendors v ON v.id = p.vendor_id
      WHERE p.id = ?
    `)
    .get(input.productId) as
    | { id: number; price: number; status: string; vendorStatus: string }
    | undefined

  if (!product || product.status !== 'approved' || product.vendorStatus !== 'active') {
    throw new Error('This product is not available.')
  }

  const stock = db
    .prepare(`
      SELECT hs.hub_id as hubId
      FROM hub_stock hs
      JOIN hubs h ON h.id = hs.hub_id
      WHERE hs.product_id = ? AND hs.available >= ? AND h.status = 'active'
      ORDER BY hs.available DESC, hs.id ASC
      LIMIT 1
    `)
    .get(product.id, input.quantity) as { hubId: number } | undefined

  const reference = `OS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const now = new Date().toISOString()

  const result = db
    .prepare(`
      INSERT INTO order_requests (
        reference, customer_id, email, destination, product_id,
        quantity, unit_price, suggested_hub_id, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
    `)
    .run(
      reference,
      input.customerId,
      input.email,
      input.destination,
      product.id,
      input.quantity,
      product.price,
      stock?.hubId ?? null,
      now,
      now,
    )

  const created = db
    .prepare(`${ORDER_SELECT} WHERE o.id = ?`)
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>

  return mapOrderRow(created)
}

const VALID_ORDER_STATUSES: ReadonlySet<string> = new Set([
  'submitted',
  'confirmed',
  'packing',
  'dispatched',
  'delivered',
  'cancelled',
])

export function updateOrderRequest(
  orderId: number,
  updates: {
    status?: OrderStatus
    assignedHubId?: number | null
    trackingReference?: string
  },
): OrderRecord | null {
  const db = getDb()
  const existing = db
    .prepare('SELECT id, status, assigned_hub_id, tracking_reference FROM order_requests WHERE id = ?')
    .get(orderId) as
    | { id: number; status: OrderStatus; assigned_hub_id: number | null; tracking_reference: string }
    | undefined

  if (!existing) return null

  const nextStatus = updates.status ?? existing.status
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    throw new Error('Invalid order status.')
  }

  const nextHubId =
    updates.assignedHubId === undefined ? existing.assigned_hub_id : updates.assignedHubId
  const nextTracking =
    updates.trackingReference === undefined
      ? existing.tracking_reference
      : updates.trackingReference.trim().slice(0, 180)
  const now = new Date().toISOString()

  db.prepare(`
    UPDATE order_requests
    SET status = ?, assigned_hub_id = ?, tracking_reference = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextHubId, nextTracking, now, orderId)

  const updated = db
    .prepare(`${ORDER_SELECT} WHERE o.id = ?`)
    .get(orderId) as Record<string, unknown>

  return mapOrderRow(updated)
}

export function createProduct(input: {
  name: string
  sku: string
  vendorId: number
  category: ProductCategory
  price: number
  description: string
  status?: 'pending' | 'approved' | 'retired'
}): ProductRecord {
  const db = getDb()
  const approved = input.status === 'approved' ? 1 : 0
  const result = db
    .prepare(`
      INSERT INTO products (
        name, sku, vendor_id, category, price, description,
        safety_reviewed, packaging_reviewed, label_reviewed, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.name.trim(),
      input.sku.trim().toUpperCase(),
      input.vendorId,
      input.category,
      input.price,
      input.description.trim(),
      approved,
      approved,
      approved,
      input.status ?? 'approved',
    )

  const id = Number(result.lastInsertRowid)
  const all = getAllProducts()
  const created = all.find((p) => p.id === id)
  if (!created) throw new Error('Failed to load created product.')
  return created
}

export function updateProductStatus(
  productId: number,
  status: 'pending' | 'approved' | 'retired',
): ProductRecord | null {
  const db = getDb()
  const approved = status === 'approved' ? 1 : 0
  const info = db
    .prepare(`
      UPDATE products
      SET status = ?,
          safety_reviewed = CASE WHEN ? = 1 THEN 1 ELSE safety_reviewed END,
          packaging_reviewed = CASE WHEN ? = 1 THEN 1 ELSE packaging_reviewed END,
          label_reviewed = CASE WHEN ? = 1 THEN 1 ELSE label_reviewed END
      WHERE id = ?
    `)
    .run(status, approved, approved, approved, productId)
  if (info.changes === 0) return null
  return getAllProducts().find((p) => p.id === productId) ?? null
}
