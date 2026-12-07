import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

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

const VENDOR_SEEDS: Array<{ name: string; province: string }> = [
  { name: 'Cordillera Highland Roasters', province: 'Benguet' },
  { name: 'Davao Cacao Collective', province: 'Davao del Sur' },
  { name: 'Bicol Heritage Food Crafts', province: 'Albay' },
  { name: 'Iloilo Hablon Weavers Guild', province: 'Iloilo' },
  { name: 'Palawan Botanicals Co-op', province: 'Palawan' },
  { name: 'Sagada Highland Coffee Guild', province: 'Mountain Province' },
  { name: 'Cebu Sun-Ripened Fruits Co-op', province: 'Cebu' },
  { name: 'Batangas Apiary & Wellness Collective', province: 'Batangas' },
]

const HUB_SEEDS: Array<{ name: string; province: string; region: string }> = [
  { name: 'DOST-NCR Taguig Fulfillment Hub', province: 'Metro Manila', region: 'NCR' },
  { name: 'DOST-IV-A Los Banos Hub', province: 'Laguna', region: 'CALABARZON' },
  { name: 'DOST-VII Cebu Regional Hub', province: 'Cebu', region: 'Central Visayas' },
  { name: 'DOST-XI Davao Mindanao Hub', province: 'Davao del Sur', region: 'Davao Region' },
]

const PRODUCT_SEEDS: Array<{
  name: string
  sku: string
  vendor: string
  category: ProductCategory
  price: number
  description: string
  image: string
  stock: Array<[number, number]>
}> = [
  {
    name: 'Benguet Single-Origin Arabica (250g)',
    sku: 'OS-COF-001',
    vendor: 'Cordillera Highland Roasters',
    category: 'Coffee & Cacao',
    price: 345,
    description:
      'Medium-roast highland Arabica beans grown by smallholder farmers in Atok, Benguet. Notes of caramel, citrus, and roasted cacao.',
    image: '/products/benguet-arabica.jpg',
    stock: [
      [0, 45],
      [1, 30],
    ],
  },
  {
    name: 'Davao Artisanal Tablea Rounds (200g)',
    sku: 'OS-CAC-002',
    vendor: 'Davao Cacao Collective',
    category: 'Coffee & Cacao',
    price: 260,
    description:
      '100% pure heirloom Davao cacao nibs stone-ground into rich sikwate rounds with zero added sugar or preservatives.',
    image: '/products/davao-tablea.jpg',
    stock: [
      [3, 60],
      [0, 25],
    ],
  },
  {
    name: 'Sagada Dark Roast Drip Coffee Box (10s)',
    sku: 'OS-COF-007',
    vendor: 'Sagada Highland Coffee Guild',
    category: 'Coffee & Cacao',
    price: 390,
    description:
      'Ten individually nitrogen-flushed pour-over drip bags filled with freshly ground Sagada dark roast Arabica for effortless brewing anywhere.',
    image: '/products/sagada-drip-coffee.jpg',
    stock: [
      [0, 50],
      [1, 35],
    ],
  },
  {
    name: 'Crispy Pili Nuts with Sea Salt & Honey',
    sku: 'OS-SNK-003',
    vendor: 'Bicol Heritage Food Crafts',
    category: 'Pantry & Snacks',
    price: 320,
    description:
      'Slow-roasted Bicol pili kernels glazed in wildflower honey and flaky sea salt. Sealed in moisture-barrier pouches.',
    image: '/products/bicol-pili-nuts.jpg',
    stock: [
      [1, 50],
      [0, 40],
    ],
  },
  {
    name: 'Cebu Sun-Dried Sweet Mangoes (200g)',
    sku: 'OS-SNK-008',
    vendor: 'Cebu Sun-Ripened Fruits Co-op',
    category: 'Pantry & Snacks',
    price: 240,
    description:
      'Naturally sweet Philippine Carabao mango slices gently dehydrated in Cebu to preserve their bright golden color and chewy texture.',
    image: '/products/cebu-dried-mangoes.jpg',
    stock: [
      [2, 70],
      [0, 40],
    ],
  },
  {
    name: 'Batangas Pure Wildflower Honey (350ml)',
    sku: 'OS-SNK-009',
    vendor: 'Batangas Apiary & Wellness Collective',
    category: 'Pantry & Snacks',
    price: 410,
    description:
      'Raw, unfiltered golden wildflower honey ethically harvested by Batangas beekeepers and lab-verified for purity.',
    image: '/products/batangas-honey.jpg',
    stock: [
      [1, 40],
      [0, 30],
    ],
  },
  {
    name: 'Handwoven Miagao Hablon Table Runner',
    sku: 'OS-CRF-004',
    vendor: 'Iloilo Hablon Weavers Guild',
    category: 'Crafts & Home',
    price: 890,
    description:
      'Loom-woven cotton and piña-blend table runner crafted by Iloilo heritage weavers using traditional geometric patterns.',
    image: '/products/iloilo-hablon-runner.jpg',
    stock: [
      [2, 20],
      [0, 15],
    ],
  },
  {
    name: 'Bicol Handwoven Abaca Market Tote',
    sku: 'OS-CRF-010',
    vendor: 'Bicol Heritage Food Crafts',
    category: 'Crafts & Home',
    price: 750,
    description:
      'Durable, structured everyday tote handwoven from sustainably harvested Bicol abaca fibers with braided natural handles.',
    image: '/products/abaca-tote-bag.jpg',
    stock: [
      [1, 25],
      [0, 20],
    ],
  },
  {
    name: 'Cold-Pressed Virgin Coconut Oil (250ml)',
    sku: 'OS-WLN-005',
    vendor: 'Palawan Botanicals Co-op',
    category: 'Wellness',
    price: 295,
    description:
      'DOST-assisted centrifuge-extracted virgin coconut oil suitable for culinary use, skin hydration, and hair care.',
    image: '/products/palawan-vco.jpg',
    stock: [
      [0, 55],
      [2, 35],
    ],
  },
  {
    name: 'Calamansi & Ginger Salabat Instant Brew',
    sku: 'OS-WLN-011',
    vendor: 'Batangas Apiary & Wellness Collective',
    category: 'Wellness',
    price: 215,
    description:
      'Soothing native ginger tea crystals infused with sun-ripened calamansi and muscovado sugar for a warming herbal cup.',
    image: '/products/ginger-salabat.jpg',
    stock: [
      [1, 60],
      [0, 45],
    ],
  },
  {
    name: 'Philippine Regional Merienda Gift Box',
    sku: 'OS-GFT-006',
    vendor: 'Bicol Heritage Food Crafts',
    category: 'Gifts & Bundles',
    price: 1150,
    description:
      'Curated MSME tasting set featuring Benguet drip coffee, Davao tablea, honey-glazed pili nuts, and local calamansi marmalade.',
    image: '/products/merienda-gift-box.jpg',
    stock: [
      [0, 25],
      [1, 20],
    ],
  },
  {
    name: 'DOST Heritage Coffee & Cacao Tasting Set',
    sku: 'OS-GFT-012',
    vendor: 'Davao Cacao Collective',
    category: 'Gifts & Bundles',
    price: 980,
    description:
      'Gift-ready presentation box pairing Cordillera Highland Arabica beans with heirloom Davao cacao tablea and roasted cacao nibs.',
    image: '/products/coffee-cacao-bundle.jpg',
    stock: [
      [0, 30],
      [3, 25],
    ],
  },
]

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
  var __onestoreSupabase: SupabaseClient | undefined
  var __onestoreSupabaseSeeded: Promise<void> | undefined
}

export function getStorageMode(): 'supabase' | 'sqlite' {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim()
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
  return url && key ? 'supabase' : 'sqlite'
}

function getSupabaseClient(): SupabaseClient {
  if (!globalThis.__onestoreSupabase) {
    const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim()
    const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()
    globalThis.__onestoreSupabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return globalThis.__onestoreSupabase
}

async function ensureSupabaseSeeded(): Promise<SupabaseClient> {
  const supabase = getSupabaseClient()
  if (!globalThis.__onestoreSupabaseSeeded) {
    globalThis.__onestoreSupabaseSeeded = (async () => {
      const { count: userCount, error: userErr } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
      if (userErr) {
        globalThis.__onestoreSupabaseSeeded = undefined
        throw new Error(
          `Supabase tables not ready. Run supabase/schema.sql in Supabase SQL Editor first. (${userErr.message})`,
        )
      }

      if (!userCount || userCount === 0) {
        await supabase.from('users').upsert(
          [
            {
              name: 'DOST System Admin',
              email: 'admin@onestore.ph',
              password_hash: hashPassword('Admin123456!'),
              role: 'admin',
            },
            {
              name: 'Juan Dela Cruz',
              email: 'juan@example.ph',
              password_hash: hashPassword('Customer123456!'),
              role: 'customer',
            },
          ],
          { onConflict: 'email', ignoreDuplicates: true },
        )
      }

      await supabase.from('vendors').upsert(
        VENDOR_SEEDS.map((v) => ({ ...v, status: 'active' })),
        { onConflict: 'name', ignoreDuplicates: true },
      )
      const { data: vendors } = await supabase.from('vendors').select('id, name')
      const vendorMap = new Map<string, number>((vendors ?? []).map((v) => [String(v.name), Number(v.id)]))

      await supabase.from('hubs').upsert(
        HUB_SEEDS.map((h) => ({ ...h, status: 'active' })),
        { onConflict: 'name', ignoreDuplicates: true },
      )
      const { data: hubs } = await supabase.from('hubs').select('id, name')
      const hubNameToId = new Map<string, number>((hubs ?? []).map((h) => [String(h.name), Number(h.id)]))
      const hubIds = HUB_SEEDS.map((h) => hubNameToId.get(h.name)).filter(
        (id): id is number => typeof id === 'number',
      )

      const { data: existingProducts } = await supabase.from('products').select('id, sku, image')
      const existingBySku = new Map<string, { id: number; image: string | null }>(
        (existingProducts ?? []).map((p) => [
          String(p.sku),
          { id: Number(p.id), image: p.image ? String(p.image) : null },
        ]),
      )

      for (const item of PRODUCT_SEEDS) {
        const existing = existingBySku.get(item.sku)
        if (existing) {
          if (!existing.image) {
            await supabase.from('products').update({ image: item.image }).eq('id', existing.id)
          }
          continue
        }

        const vendorId = vendorMap.get(item.vendor)
        if (!vendorId) continue

        const { data: inserted } = await supabase
          .from('products')
          .insert({
            name: item.name,
            sku: item.sku,
            vendor_id: vendorId,
            category: item.category,
            price: item.price,
            description: item.description,
            image: item.image,
            safety_reviewed: true,
            packaging_reviewed: true,
            label_reviewed: true,
            status: 'approved',
          })
          .select('id')
          .single()

        if (inserted) {
          const stockRows = item.stock
            .map(([hubIdx, qty]) =>
              hubIds[hubIdx]
                ? { product_id: Number(inserted.id), hub_id: hubIds[hubIdx], available: qty }
                : null,
            )
            .filter(
              (row): row is { product_id: number; hub_id: number; available: number } =>
                row !== null,
            )
          if (stockRows.length) {
            await supabase
              .from('hub_stock')
              .upsert(stockRows, { onConflict: 'product_id,hub_id', ignoreDuplicates: true })
          }
        }
      }
    })()
  }

  await globalThis.__onestoreSupabaseSeeded
  return supabase
}

function initializeSqlite(db: DatabaseSync) {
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

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }
  if (userCount.count === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    )
    insertUser.run('DOST System Admin', 'admin@onestore.ph', hashPassword('Admin123456!'), 'admin')
    insertUser.run('Juan Dela Cruz', 'juan@example.ph', hashPassword('Customer123456!'), 'customer')
  }

  const findVendor = db.prepare('SELECT id FROM vendors WHERE name = ?')
  const insertVendor = db.prepare('INSERT INTO vendors (name, province, status) VALUES (?, ?, ?)')
  const vendorIds = new Map<string, number>()

  for (const v of VENDOR_SEEDS) {
    const existing = findVendor.get(v.name) as { id: number } | undefined
    if (existing) {
      vendorIds.set(v.name, Number(existing.id))
    } else {
      vendorIds.set(v.name, Number(insertVendor.run(v.name, v.province, 'active').lastInsertRowid))
    }
  }

  const findHub = db.prepare('SELECT id FROM hubs WHERE name = ?')
  const insertHub = db.prepare(
    'INSERT INTO hubs (name, province, region, status) VALUES (?, ?, ?, ?)',
  )
  const hubIds: number[] = []

  for (const h of HUB_SEEDS) {
    const existing = findHub.get(h.name) as { id: number } | undefined
    if (existing) {
      hubIds.push(Number(existing.id))
    } else {
      hubIds.push(Number(insertHub.run(h.name, h.province, h.region, 'active').lastInsertRowid))
    }
  }

  const findProductBySku = db.prepare('SELECT id, image FROM products WHERE sku = ?')
  const updateProductImage = db.prepare('UPDATE products SET image = ? WHERE id = ?')
  const insertProduct = db.prepare(`
    INSERT INTO products (
      name, sku, vendor_id, category, price, description, image,
      safety_reviewed, packaging_reviewed, label_reviewed, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 'approved')
  `)
  const insertStock = db.prepare(
    'INSERT OR IGNORE INTO hub_stock (product_id, hub_id, available) VALUES (?, ?, ?)',
  )

  for (const item of PRODUCT_SEEDS) {
    const existing = findProductBySku.get(item.sku) as
      | { id: number; image: string | null }
      | undefined
    if (existing) {
      if (!existing.image) {
        updateProductImage.run(item.image, existing.id)
      }
      continue
    }

    const vendorId = vendorIds.get(item.vendor)
    if (!vendorId) continue

    const productId = Number(
      insertProduct.run(
        item.name,
        item.sku,
        vendorId,
        item.category,
        item.price,
        item.description,
        item.image,
      ).lastInsertRowid,
    )

    for (const [hubIdx, qty] of item.stock) {
      const hubId = hubIds[hubIdx]
      if (hubId) {
        insertStock.run(productId, hubId, qty)
      }
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__onestoreDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true })
    }
    const db = new DatabaseSync(DB_PATH)
    initializeSqlite(db)
    globalThis.__onestoreDb = db
  }
  return globalThis.__onestoreDb
}

// ---------------------------------------------------------------------------
// Auth & Session Helpers (used by app-auth.ts)
// ---------------------------------------------------------------------------

export async function findSessionUser(token: string): Promise<UserRecord | null> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data: session } = await supabase
      .from('sessions')
      .select('token, user_id, expires_at')
      .eq('token', token)
      .maybeSingle()

    if (!session) return null
    if (new Date(String(session.expires_at)).getTime() <= Date.now()) {
      await supabase.from('sessions').delete().eq('token', token)
      return null
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, name, email, role, created_at')
      .eq('id', session.user_id)
      .maybeSingle()

    if (!user) return null
    return {
      id: Number(user.id),
      name: String(user.name),
      email: String(user.email),
      role: user.role as UserRole,
      createdAt: String(user.created_at),
    }
  }

  const db = getDb()
  const row = db
    .prepare(`
      SELECT u.id, u.name, u.email, u.role, u.created_at as createdAt, s.expires_at as expiresAt
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `)
    .get(token) as
    | { id: number; name: string; email: string; role: UserRole; createdAt: string; expiresAt: string }
    | undefined

  if (!row) return null
  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    return null
  }
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role,
    createdAt: String(row.createdAt),
  }
}

export async function insertSession(token: string, userId: number, expiresAt: string): Promise<void> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { error } = await supabase
      .from('sessions')
      .insert({ token, user_id: userId, expires_at: expiresAt })
    if (error) throw new Error(error.message)
    return
  }

  const db = getDb()
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt,
  )
}

export async function deleteSession(token: string): Promise<void> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    await supabase.from('sessions').delete().eq('token', token)
    return
  }
  const db = getDb()
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
}

export async function findUserWithPasswordByEmail(
  email: string,
): Promise<(UserRecord & { passwordHash: string }) | null> {
  const normalized = email.trim().toLowerCase()
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data } = await supabase
      .from('users')
      .select('id, name, email, password_hash, role, created_at')
      .eq('email', normalized)
      .maybeSingle()

    if (!data) return null
    return {
      id: Number(data.id),
      name: String(data.name),
      email: String(data.email),
      passwordHash: String(data.password_hash),
      role: data.role as UserRole,
      createdAt: String(data.created_at),
    }
  }

  const db = getDb()
  const row = db
    .prepare(
      'SELECT id, name, email, password_hash as passwordHash, role, created_at as createdAt FROM users WHERE email = ?',
    )
    .get(normalized) as (UserRecord & { passwordHash: string }) | undefined

  if (!row) return null
  return {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.passwordHash),
    role: row.role,
    createdAt: String(row.createdAt),
  }
}

export async function createCustomerUser(
  name: string,
  email: string,
  passwordHash: string,
): Promise<UserRecord> {
  const normalized = email.trim().toLowerCase()
  const now = new Date().toISOString()

  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data, error } = await supabase
      .from('users')
      .insert({
        name: name.trim(),
        email: normalized,
        password_hash: passwordHash,
        role: 'customer',
        created_at: now,
      })
      .select('id, name, email, role, created_at')
      .single()

    if (error || !data) {
      throw new Error(
        error?.code === '23505'
          ? 'An account with this email already exists.'
          : error?.message || 'Unable to create account.',
      )
    }

    return {
      id: Number(data.id),
      name: String(data.name),
      email: String(data.email),
      role: data.role as UserRole,
      createdAt: String(data.created_at),
    }
  }

  const db = getDb()
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalized) as
    | { id: number }
    | undefined
  if (existing) {
    throw new Error('An account with this email already exists.')
  }

  const res = db
    .prepare(
      "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'customer', ?)",
    )
    .run(name.trim(), normalized, passwordHash, now)

  return {
    id: Number(res.lastInsertRowid),
    name: name.trim(),
    email: normalized,
    role: 'customer',
    createdAt: now,
  }
}

// ---------------------------------------------------------------------------
// Catalog Queries
// ---------------------------------------------------------------------------

export async function getApprovedProducts(): Promise<ProductRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const [{ data: products }, { data: vendors }] = await Promise.all([
      supabase.from('products').select('*').eq('status', 'approved').order('name', { ascending: true }),
      supabase.from('vendors').select('*').eq('status', 'active'),
    ])
    const vendorMap = new Map<number, { name: string; province: string }>(
      (vendors ?? []).map((v) => [Number(v.id), { name: String(v.name), province: String(v.province) }]),
    )
    return (products ?? [])
      .filter((p) => vendorMap.has(Number(p.vendor_id)))
      .map((p) => {
        const v = vendorMap.get(Number(p.vendor_id))!
        return {
          id: Number(p.id),
          name: String(p.name),
          sku: String(p.sku),
          vendorId: Number(p.vendor_id),
          vendor: v.name,
          province: v.province,
          category: p.category as ProductCategory,
          price: Number(p.price),
          description: String(p.description),
          image: p.image ? String(p.image) : null,
          safetyReviewed: Boolean(p.safety_reviewed),
          packagingReviewed: Boolean(p.packaging_reviewed),
          labelReviewed: Boolean(p.label_reviewed),
          status: p.status as ProductRecord['status'],
        }
      })
  }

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

export async function getAllProducts(): Promise<ProductRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const [{ data: products }, { data: vendors }] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('vendors').select('*'),
    ])
    const vendorMap = new Map<number, { name: string; province: string }>(
      (vendors ?? []).map((v) => [Number(v.id), { name: String(v.name), province: String(v.province) }]),
    )
    return (products ?? []).map((p) => {
      const v = vendorMap.get(Number(p.vendor_id)) ?? { name: 'Local enterprise', province: '' }
      return {
        id: Number(p.id),
        name: String(p.name),
        sku: String(p.sku),
        vendorId: Number(p.vendor_id),
        vendor: v.name,
        province: v.province,
        category: p.category as ProductCategory,
        price: Number(p.price),
        description: String(p.description),
        image: p.image ? String(p.image) : null,
        safetyReviewed: Boolean(p.safety_reviewed),
        packagingReviewed: Boolean(p.packaging_reviewed),
        labelReviewed: Boolean(p.label_reviewed),
        status: p.status as ProductRecord['status'],
      }
    })
  }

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

export async function getActiveHubs(): Promise<HubRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data } = await supabase
      .from('hubs')
      .select('id, name, province, region, status')
      .eq('status', 'active')
      .order('name', { ascending: true })
    return (data ?? []).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      province: String(r.province),
      region: String(r.region),
      status: r.status as HubRecord['status'],
    }))
  }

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

export async function getActiveVendorCount(): Promise<number> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { count } = await supabase
      .from('vendors')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active')
    return Number(count ?? 0)
  }

  const db = getDb()
  const row = db
    .prepare("SELECT COUNT(*) as count FROM vendors WHERE status = 'active'")
    .get() as { count: number }
  return Number(row.count)
}

export async function getAllVendors(): Promise<VendorRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data } = await supabase
      .from('vendors')
      .select('id, name, province, status')
      .order('name', { ascending: true })
    return (data ?? []).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      province: String(r.province),
      status: r.status as VendorRecord['status'],
    }))
  }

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

// ---------------------------------------------------------------------------
// Orders & Account Sync Queries
// ---------------------------------------------------------------------------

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

async function hydrateSupabaseOrders(
  supabase: SupabaseClient,
  rawOrders: Array<Record<string, unknown>>,
): Promise<OrderRecord[]> {
  if (rawOrders.length === 0) return []
  const [{ data: users }, { data: products }, { data: hubs }] = await Promise.all([
    supabase.from('users').select('id, name'),
    supabase.from('products').select('id, name, category'),
    supabase.from('hubs').select('id, name'),
  ])
  const userMap = new Map<number, string>((users ?? []).map((u) => [Number(u.id), String(u.name)]))
  const prodMap = new Map<number, { name: string; category: string }>(
    (products ?? []).map((p) => [Number(p.id), { name: String(p.name), category: String(p.category) }]),
  )
  const hubMap = new Map<number, string>((hubs ?? []).map((h) => [Number(h.id), String(h.name)]))

  return rawOrders.map((o) => {
    const prod = prodMap.get(Number(o.product_id)) ?? { name: 'Marketplace item', category: '' }
    const suggestedId = o.suggested_hub_id != null ? Number(o.suggested_hub_id) : null
    const assignedId = o.assigned_hub_id != null ? Number(o.assigned_hub_id) : null
    return {
      id: Number(o.id),
      reference: String(o.reference),
      customerId: Number(o.customer_id),
      customerName: userMap.get(Number(o.customer_id)) ?? 'Customer',
      email: String(o.email),
      destination: String(o.destination),
      productId: Number(o.product_id),
      productName: prod.name,
      productCategory: prod.category,
      quantity: Number(o.quantity),
      unitPrice: Number(o.unit_price),
      suggestedHubId: suggestedId,
      suggestedHubName: suggestedId ? hubMap.get(suggestedId) ?? null : null,
      assignedHubId: assignedId,
      assignedHubName: assignedId ? hubMap.get(assignedId) ?? null : null,
      trackingReference: String(o.tracking_reference ?? ''),
      status: o.status as OrderStatus,
      createdAt: String(o.created_at),
      updatedAt: String(o.updated_at),
    }
  })
}

export async function getCustomerOrders(customerId: number): Promise<OrderRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data } = await supabase
      .from('order_requests')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })
    return hydrateSupabaseOrders(supabase, (data ?? []) as Array<Record<string, unknown>>)
  }

  const db = getDb()
  const rows = db
    .prepare(`${ORDER_SELECT} WHERE o.customer_id = ? ORDER BY o.created_at DESC, o.id DESC`)
    .all(customerId) as Array<Record<string, unknown>>
  return rows.map(mapOrderRow)
}

export async function getAllOrders(): Promise<OrderRecord[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data } = await supabase
      .from('order_requests')
      .select('*')
      .order('created_at', { ascending: false })
    return hydrateSupabaseOrders(supabase, (data ?? []) as Array<Record<string, unknown>>)
  }

  const db = getDb()
  const rows = db
    .prepare(`${ORDER_SELECT} ORDER BY o.created_at DESC, o.id DESC`)
    .all() as Array<Record<string, unknown>>
  return rows.map(mapOrderRow)
}

export async function getAllAccounts(): Promise<AccountSummary[]> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const [{ data: users }, { data: orders }] = await Promise.all([
      supabase
        .from('users')
        .select('id, name, email, role, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('order_requests').select('customer_id, quantity, unit_price, status, created_at'),
    ])

    const stats = new Map<number, { count: number; spent: number; lastOrderAt: string | null }>()
    for (const o of orders ?? []) {
      const cid = Number(o.customer_id)
      const cur = stats.get(cid) ?? { count: 0, spent: 0, lastOrderAt: null }
      cur.count += 1
      if (o.status !== 'cancelled') {
        cur.spent += Number(o.quantity) * Number(o.unit_price)
      }
      const createdAt = String(o.created_at)
      if (!cur.lastOrderAt || createdAt > cur.lastOrderAt) {
        cur.lastOrderAt = createdAt
      }
      stats.set(cid, cur)
    }

    return (users ?? []).map((u) => {
      const s = stats.get(Number(u.id)) ?? { count: 0, spent: 0, lastOrderAt: null }
      return {
        id: Number(u.id),
        name: String(u.name),
        email: String(u.email),
        role: u.role as UserRole,
        createdAt: String(u.created_at),
        orderCount: s.count,
        totalSpent: s.spent,
        lastOrderAt: s.lastOrderAt,
      }
    })
  }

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

export async function createOrderRequest(input: {
  customerId: number
  email: string
  productId: number
  destination: string
  quantity: number
}): Promise<OrderRecord> {
  const reference = `OS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const now = new Date().toISOString()

  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data: product } = await supabase
      .from('products')
      .select('id, price, status, vendor_id')
      .eq('id', input.productId)
      .maybeSingle()

    if (!product || product.status !== 'approved') {
      throw new Error('This product is not available.')
    }

    const { data: vendor } = await supabase
      .from('vendors')
      .select('status')
      .eq('id', product.vendor_id)
      .maybeSingle()
    if (!vendor || vendor.status !== 'active') {
      throw new Error('This product is not available.')
    }

    const { data: stockRows } = await supabase
      .from('hub_stock')
      .select('hub_id, available')
      .eq('product_id', product.id)
      .gte('available', input.quantity)
      .order('available', { ascending: false })
      .limit(1)

    const suggestedHubId = stockRows?.[0] ? Number(stockRows[0].hub_id) : null

    const { data: inserted, error } = await supabase
      .from('order_requests')
      .insert({
        reference,
        customer_id: input.customerId,
        email: input.email,
        destination: input.destination,
        product_id: Number(product.id),
        quantity: input.quantity,
        unit_price: Number(product.price),
        suggested_hub_id: suggestedHubId,
        status: 'submitted',
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single()

    if (error || !inserted) {
      throw new Error(error?.message || 'Could not submit order request.')
    }

    const hydrated = await hydrateSupabaseOrders(supabase, [inserted as Record<string, unknown>])
    return hydrated[0]!
  }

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

export async function updateOrderRequest(
  orderId: number,
  updates: {
    status?: OrderStatus
    assignedHubId?: number | null
    trackingReference?: string
  },
): Promise<OrderRecord | null> {
  if (updates.status && !VALID_ORDER_STATUSES.has(updates.status)) {
    throw new Error('Invalid order status.')
  }
  const now = new Date().toISOString()

  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const payload: Record<string, unknown> = { updated_at: now }
    if (updates.status !== undefined) payload.status = updates.status
    if (updates.assignedHubId !== undefined) payload.assigned_hub_id = updates.assignedHubId
    if (updates.trackingReference !== undefined) {
      payload.tracking_reference = updates.trackingReference.trim().slice(0, 180)
    }

    const { data, error } = await supabase
      .from('order_requests')
      .update(payload)
      .eq('id', orderId)
      .select('*')
      .maybeSingle()

    if (error) throw new Error(error.message)
    if (!data) return null
    const hydrated = await hydrateSupabaseOrders(supabase, [data as Record<string, unknown>])
    return hydrated[0] ?? null
  }

  const db = getDb()
  const existing = db
    .prepare('SELECT id, status, assigned_hub_id, tracking_reference FROM order_requests WHERE id = ?')
    .get(orderId) as
    | { id: number; status: OrderStatus; assigned_hub_id: number | null; tracking_reference: string }
    | undefined

  if (!existing) return null

  const nextStatus = updates.status ?? existing.status
  const nextHubId =
    updates.assignedHubId === undefined ? existing.assigned_hub_id : updates.assignedHubId
  const nextTracking =
    updates.trackingReference === undefined
      ? existing.tracking_reference
      : updates.trackingReference.trim().slice(0, 180)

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

export async function createProduct(input: {
  name: string
  sku: string
  vendorId: number
  category: ProductCategory
  price: number
  description: string
  image?: string | null
  status?: 'pending' | 'approved' | 'retired'
}): Promise<ProductRecord> {
  const approved = (input.status ?? 'approved') === 'approved'
  const image = input.image?.trim() ? input.image.trim() : null

  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const { data, error } = await supabase
      .from('products')
      .insert({
        name: input.name.trim(),
        sku: input.sku.trim().toUpperCase(),
        vendor_id: input.vendorId,
        category: input.category,
        price: input.price,
        description: input.description.trim(),
        image,
        safety_reviewed: approved,
        packaging_reviewed: approved,
        label_reviewed: approved,
        status: input.status ?? 'approved',
      })
      .select('id')
      .single()

    if (error || !data) throw new Error(error?.message || 'Failed to create product.')
    const all = await getAllProducts()
    const created = all.find((p) => p.id === Number(data.id))
    if (!created) throw new Error('Failed to load created product.')
    return created
  }

  const db = getDb()
  const approvedInt = approved ? 1 : 0
  const result = db
    .prepare(`
      INSERT INTO products (
        name, sku, vendor_id, category, price, description, image,
        safety_reviewed, packaging_reviewed, label_reviewed, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      input.name.trim(),
      input.sku.trim().toUpperCase(),
      input.vendorId,
      input.category,
      input.price,
      input.description.trim(),
      image,
      approvedInt,
      approvedInt,
      approvedInt,
      input.status ?? 'approved',
    )

  const id = Number(result.lastInsertRowid)
  const all = await getAllProducts()
  const created = all.find((p) => p.id === id)
  if (!created) throw new Error('Failed to load created product.')
  return created
}

export async function updateProductStatus(
  productId: number,
  status: 'pending' | 'approved' | 'retired',
): Promise<ProductRecord | null> {
  if (getStorageMode() === 'supabase') {
    const supabase = await ensureSupabaseSeeded()
    const payload: Record<string, unknown> = { status }
    if (status === 'approved') {
      payload.safety_reviewed = true
      payload.packaging_reviewed = true
      payload.label_reviewed = true
    }
    const { data, error } = await supabase
      .from('products')
      .update(payload)
      .eq('id', productId)
      .select('id')
      .maybeSingle()

    if (error) throw new Error(error.message)
    if (!data) return null
    const all = await getAllProducts()
    return all.find((p) => p.id === productId) ?? null
  }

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
  const all = await getAllProducts()
  return all.find((p) => p.id === productId) ?? null
}
