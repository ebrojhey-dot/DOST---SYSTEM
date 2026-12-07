import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createClient } from '@supabase/supabase-js'

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (key && !process.env[key]) {
      process.env[key] = val
    }
  }
}

loadEnvLocal()

const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim()
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()

if (!url || !serviceKey) {
  console.error(
    'MISSING_ENV: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before running this sync.',
  )
  process.exit(1)
}

const dbPath = path.join(process.cwd(), 'data', 'onestore.db')
if (!fs.existsSync(dbPath)) {
  console.error('MISSING_LOCAL_DB: data/onestore.db not found.')
  process.exit(1)
}

const sqlite = new DatabaseSync(dbPath)
const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function main() {
  // 1. Sync users (preserve password hashes & roles)
  const localUsers = sqlite
    .prepare('SELECT id, name, email, password_hash, role, created_at FROM users ORDER BY id ASC')
    .all()
  const userIdMap = new Map()

  for (const u of localUsers) {
    const email = String(u.email).trim().toLowerCase()
    const { data, error } = await supabase
      .from('users')
      .upsert(
        {
          name: String(u.name),
          email,
          password_hash: String(u.password_hash),
          role: String(u.role),
          created_at: new Date(String(u.created_at)).toISOString(),
        },
        { onConflict: 'email' },
      )
      .select('id')
      .single()
    if (error) throw new Error(`Users sync error (${email}): ${error.message}`)
    userIdMap.set(Number(u.id), Number(data.id))
  }

  // 2. Sync vendors
  const localVendors = sqlite
    .prepare('SELECT id, name, province, status, created_at FROM vendors ORDER BY id ASC')
    .all()
  const vendorIdMap = new Map()

  for (const v of localVendors) {
    const { data, error } = await supabase
      .from('vendors')
      .upsert(
        {
          name: String(v.name),
          province: String(v.province),
          status: String(v.status),
          created_at: new Date(String(v.created_at)).toISOString(),
        },
        { onConflict: 'name' },
      )
      .select('id')
      .single()
    if (error) throw new Error(`Vendors sync error (${v.name}): ${error.message}`)
    vendorIdMap.set(Number(v.id), Number(data.id))
  }

  // 3. Sync hubs
  const localHubs = sqlite
    .prepare('SELECT id, name, province, region, status, created_at FROM hubs ORDER BY id ASC')
    .all()
  const hubIdMap = new Map()

  for (const h of localHubs) {
    const { data, error } = await supabase
      .from('hubs')
      .upsert(
        {
          name: String(h.name),
          province: String(h.province),
          region: String(h.region),
          status: String(h.status),
          created_at: new Date(String(h.created_at)).toISOString(),
        },
        { onConflict: 'name' },
      )
      .select('id')
      .single()
    if (error) throw new Error(`Hubs sync error (${h.name}): ${error.message}`)
    hubIdMap.set(Number(h.id), Number(data.id))
  }

  // 4. Sync products
  const localProducts = sqlite
    .prepare(
      'SELECT id, name, sku, vendor_id, category, price, description, image, safety_reviewed, packaging_reviewed, label_reviewed, status, created_at FROM products ORDER BY id ASC',
    )
    .all()
  const productIdMap = new Map()

  for (const p of localProducts) {
    const mappedVendorId = vendorIdMap.get(Number(p.vendor_id))
    if (!mappedVendorId) continue
    const { data, error } = await supabase
      .from('products')
      .upsert(
        {
          name: String(p.name),
          sku: String(p.sku),
          vendor_id: mappedVendorId,
          category: String(p.category),
          price: Number(p.price),
          description: String(p.description),
          image: p.image ? String(p.image) : null,
          safety_reviewed: Boolean(p.safety_reviewed),
          packaging_reviewed: Boolean(p.packaging_reviewed),
          label_reviewed: Boolean(p.label_reviewed),
          status: String(p.status),
          created_at: new Date(String(p.created_at)).toISOString(),
        },
        { onConflict: 'sku' },
      )
      .select('id')
      .single()
    if (error) throw new Error(`Products sync error (${p.sku}): ${error.message}`)
    productIdMap.set(Number(p.id), Number(data.id))
  }

  // 5. Sync hub_stock
  const localStock = sqlite
    .prepare('SELECT product_id, hub_id, available FROM hub_stock')
    .all()

  for (const s of localStock) {
    const productId = productIdMap.get(Number(s.product_id))
    const hubId = hubIdMap.get(Number(s.hub_id))
    if (!productId || !hubId) continue
    const { error } = await supabase
      .from('hub_stock')
      .upsert(
        { product_id: productId, hub_id: hubId, available: Number(s.available) },
        { onConflict: 'product_id,hub_id' },
      )
    if (error) throw new Error(`Hub stock sync error: ${error.message}`)
  }

  // 6. Sync order_requests
  const localOrders = sqlite
    .prepare(
      'SELECT reference, customer_id, email, destination, product_id, quantity, unit_price, suggested_hub_id, assigned_hub_id, tracking_reference, status, created_at, updated_at FROM order_requests ORDER BY id ASC',
    )
    .all()

  for (const o of localOrders) {
    const customerId = userIdMap.get(Number(o.customer_id))
    const productId = productIdMap.get(Number(o.product_id))
    if (!customerId || !productId) continue
    const { error } = await supabase.from('order_requests').upsert(
      {
        reference: String(o.reference),
        customer_id: customerId,
        email: String(o.email),
        destination: String(o.destination),
        product_id: productId,
        quantity: Number(o.quantity),
        unit_price: Number(o.unit_price),
        suggested_hub_id:
          o.suggested_hub_id != null ? hubIdMap.get(Number(o.suggested_hub_id)) ?? null : null,
        assigned_hub_id:
          o.assigned_hub_id != null ? hubIdMap.get(Number(o.assigned_hub_id)) ?? null : null,
        tracking_reference: String(o.tracking_reference ?? ''),
        status: String(o.status),
        created_at: new Date(String(o.created_at)).toISOString(),
        updated_at: new Date(String(o.updated_at)).toISOString(),
      },
      { onConflict: 'reference' },
    )
    if (error) throw new Error(`Orders sync error (${o.reference}): ${error.message}`)
  }

  // Verify final counts in Supabase
  const tables = ['users', 'vendors', 'hubs', 'products', 'hub_stock', 'order_requests']
  const summary = {}
  for (const table of tables) {
    const { count } = await supabase.from(table).select('id', { count: 'exact', head: true })
    summary[table] = count ?? 0
  }
  console.log('SUPABASE_SYNC_COMPLETE', JSON.stringify(summary))
}

main().catch((err) => {
  console.error('SYNC_FAILED:', err.message)
  process.exit(1)
})
