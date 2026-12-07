'use client'

import { useCallback, useEffect, useState } from 'react'
import type {
  AccountSummary,
  HubRecord,
  OrderRecord,
  OrderStatus,
  ProductCategory,
  ProductRecord,
  VendorRecord,
} from '@/lib/db'

const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
const dateFmt = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
})

const ORDER_STATUSES: OrderStatus[] = [
  'submitted',
  'confirmed',
  'packing',
  'dispatched',
  'delivered',
  'cancelled',
]

const CATEGORIES: ProductCategory[] = [
  'Pantry & Snacks',
  'Coffee & Cacao',
  'Crafts & Home',
  'Wellness',
  'Gifts & Bundles',
]

const statusBadge: Record<OrderStatus, string> = {
  submitted: 'bg-[#e8f2eb] text-[#20583f]',
  confirmed: 'bg-[#e2effb] text-[#174a7e]',
  packing: 'bg-[#fef3d6] text-[#82550b]',
  dispatched: 'bg-[#ede9fe] text-[#4c2889]',
  delivered: 'bg-[#dcfce7] text-[#14532d]',
  cancelled: 'bg-[#fee2e2] text-[#991b1b]',
}

type SyncPayload = {
  syncedAt: string
  storageMode: 'supabase' | 'sqlite'
  orders: OrderRecord[]
  accounts: AccountSummary[]
  products: ProductRecord[]
  vendors: VendorRecord[]
  hubs: HubRecord[]
}

function OrderRow({
  order,
  hubs,
  onSaved,
}: {
  order: OrderRecord
  hubs: HubRecord[]
  onSaved: (updated: OrderRecord) => void
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status)
  const [assignedHubId, setAssignedHubId] = useState<string>(
    order.assignedHubId ? String(order.assignedHubId) : order.suggestedHubId ? String(order.suggestedHubId) : '',
  )
  const [tracking, setTracking] = useState(order.trackingReference)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setStatus(order.status)
    setAssignedHubId(
      order.assignedHubId ? String(order.assignedHubId) : order.suggestedHubId ? String(order.suggestedHubId) : '',
    )
    setTracking(order.trackingReference)
  }, [order.status, order.assignedHubId, order.suggestedHubId, order.trackingReference])

  const save = async () => {
    setSaving(true)
    setNotice('')
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          assignedHubId: assignedHubId ? Number(assignedHubId) : null,
          trackingReference: tracking,
        }),
      })
      const data = (await res.json()) as { order?: OrderRecord; error?: string }
      if (!res.ok || !data.order) {
        setNotice(data.error ?? 'Save failed.')
      } else {
        onSaved(data.order)
        setNotice('Synced to customer account')
        setTimeout(() => setNotice(''), 2500)
      }
    } catch {
      setNotice('Network error while saving.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="rounded-2xl border border-[#dfe9e1] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-[#155240]">{order.reference}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${statusBadge[order.status]}`}
            >
              {order.status}
            </span>
          </div>
          <h3 className="mt-1 text-lg font-bold">
            {order.productName} <span className="font-normal text-[#475c50]">× {order.quantity}</span>
          </h3>
          <p className="mt-1 text-sm text-[#475c50]">
            Customer: <strong>{order.customerName}</strong> ({order.email}) · Destination:{' '}
            <strong>{order.destination}</strong>
          </p>
          <p className="mt-1 text-xs text-[#5d7166]">
            Placed {dateFmt.format(new Date(order.createdAt))} · Subtotal:{' '}
            <strong className="text-[#142c23]">{money.format(order.unitPrice * order.quantity)}</strong>
            {order.suggestedHubName && <> · Suggested hub: {order.suggestedHubName}</>}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 border-t border-[#ebf1ec] pt-4 sm:grid-cols-4">
        <label className="block text-xs font-semibold text-[#475c50]">
          Order Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OrderStatus)}
            className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] bg-white px-2.5 text-sm font-medium text-[#142c23]"
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-[#475c50]">
          Assigned Hub
          <select
            value={assignedHubId}
            onChange={(e) => setAssignedHubId(e.target.value)}
            className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] bg-white px-2.5 text-sm font-medium text-[#142c23]"
          >
            <option value="">Unassigned</option>
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-[#475c50]">
          Tracking Reference
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="e.g. LBC-882910"
            className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] bg-white px-2.5 text-sm text-[#142c23]"
          />
        </label>

        <div className="flex flex-col justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={save}
            className="min-h-10 rounded-lg bg-[#155240] px-4 text-sm font-semibold text-white hover:bg-[#0b382b] disabled:opacity-60"
          >
            {saving ? 'Syncing…' : 'Update & Sync'}
          </button>
          {notice && <span className="mt-1 text-center text-xs font-semibold text-[#155240]">{notice}</span>}
        </div>
      </div>
    </article>
  )
}

export default function AdminDashboard({ initialData }: { initialData: SyncPayload }) {
  const [data, setData] = useState<SyncPayload>(initialData)
  const [tab, setTab] = useState<'orders' | 'accounts' | 'catalog'>('orders')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [syncing, setSyncing] = useState(false)

  // New product form state
  const [prodName, setProdName] = useState('')
  const [prodSku, setProdSku] = useState('')
  const [prodVendorId, setProdVendorId] = useState(
    initialData.vendors[0] ? String(initialData.vendors[0].id) : '',
  )
  const [prodCategory, setProdCategory] = useState<ProductCategory>('Pantry & Snacks')
  const [prodPrice, setProdPrice] = useState('250')
  const [prodImage, setProdImage] = useState('')
  const [prodDesc, setProdDesc] = useState('')
  const [prodMsg, setProdMsg] = useState('')

  const syncNow = useCallback(async () => {
    setSyncing(true)
    try {
      const res = await fetch('/api/admin/sync', { cache: 'no-store' })
      if (!res.ok) return
      const fresh = (await res.json()) as SyncPayload
      setData(fresh)
    } catch {
      // Ignore transient poll errors
    } finally {
      setSyncing(false)
    }
  }, [])

  useEffect(() => {
    const id = setInterval(syncNow, 4000)
    return () => clearInterval(id)
  }, [syncNow])

  const pendingOrders = data.orders.filter((o) => o.status === 'submitted').length
  const totalRevenue = data.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.unitPrice * o.quantity, 0)
  const customerCount = data.accounts.filter((a) => a.role === 'customer').length

  const filteredOrders =
    statusFilter === 'all'
      ? data.orders
      : data.orders.filter((o) => o.status === statusFilter)

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setProdMsg('')
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: prodName,
        sku: prodSku,
        vendorId: Number(prodVendorId),
        category: prodCategory,
        price: Number(prodPrice),
        image: prodImage,
        description: prodDesc,
      }),
    })
    const result = (await res.json()) as { product?: ProductRecord; error?: string }
    if (!res.ok || !result.product) {
      setProdMsg(result.error ?? 'Failed to add product.')
      return
    }
    setProdName('')
    setProdSku('')
    setProdImage('')
    setProdDesc('')
    setProdMsg(`Added "${result.product.name}" to the live marketplace.`)
    await syncNow()
  }

  const toggleProductStatus = async (product: ProductRecord) => {
    const nextStatus = product.status === 'approved' ? 'retired' : 'approved'
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    if (res.ok) {
      await syncNow()
    }
  }

  return (
    <div className="space-y-6">
      {/* Live sync bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfe9e1] bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <span className="size-2.5 rounded-full bg-[#22c55e]" />
          <span className="font-bold text-[#113f32]">Live Backend Sync Active</span>
          <span className="rounded-full bg-[#e8f2eb] px-2.5 py-0.5 text-xs font-bold text-[#155240]">
            {data.storageMode === 'supabase' ? 'Supabase Cloud' : 'Local SQLite'}
          </span>
          <span className="text-[#475c50]">
            · Last synced {dateFmt.format(new Date(data.syncedAt))}
          </span>
        </div>
        <button
          type="button"
          onClick={syncNow}
          disabled={syncing}
          className="min-h-9 rounded-lg border border-[#ccd7d0] bg-[#fafbf8] px-3 text-xs font-bold text-[#155240] hover:bg-[#e8f2eb]"
        >
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#dfe9e1] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#475c50]">Total Orders</p>
          <p className="mt-2 text-3xl font-extrabold text-[#113f32]">{data.orders.length}</p>
          <p className="mt-1 text-xs text-[#216449]">{pendingOrders} awaiting confirmation</p>
        </div>
        <div className="rounded-2xl border border-[#dfe9e1] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#475c50]">
            Synced Accounts
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#113f32]">{data.accounts.length}</p>
          <p className="mt-1 text-xs text-[#216449]">{customerCount} registered customers</p>
        </div>
        <div className="rounded-2xl border border-[#dfe9e1] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#475c50]">
            Active Order Value
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#113f32]">{money.format(totalRevenue)}</p>
          <p className="mt-1 text-xs text-[#216449]">Excludes cancelled requests</p>
        </div>
        <div className="rounded-2xl border border-[#dfe9e1] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#475c50]">
            Marketplace Catalog
          </p>
          <p className="mt-2 text-3xl font-extrabold text-[#113f32]">{data.products.length}</p>
          <p className="mt-1 text-xs text-[#216449]">{data.hubs.length} active regional hubs</p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#dfe9e1] pb-3">
        {(
          [
            ['orders', `Live Orders (${data.orders.length})`],
            ['accounts', `Synced Accounts (${data.accounts.length})`],
            ['catalog', `Catalog & Hubs (${data.products.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-xl px-4 text-sm font-bold transition ${
              tab === key
                ? 'bg-[#155240] text-white'
                : 'border border-[#dfe9e1] bg-white text-[#234a3c] hover:bg-[#eaf3eb]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Orders Tab */}
      {tab === 'orders' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Incoming Customer Orders</h2>
            <label className="flex items-center gap-2 text-sm font-semibold">
              Filter status:
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-10 rounded-lg border border-[#ccd7d0] bg-white px-3 text-sm"
              >
                <option value="all">All ({data.orders.length})</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-[#dfe9e1] bg-white p-8 text-center text-sm text-[#475c50]">
              No orders in this status yet. When any customer submits an order from the storefront,
              it will automatically appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  hubs={data.hubs}
                  onSaved={(updated) =>
                    setData((prev) => ({
                      ...prev,
                      orders: prev.orders.map((o) => (o.id === updated.id ? updated : o)),
                    }))
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Accounts Tab */}
      {tab === 'accounts' && (
        <section className="overflow-hidden rounded-2xl border border-[#dfe9e1] bg-white">
          <div className="border-b border-[#ebf1ec] px-5 py-4">
            <h2 className="text-xl font-bold">All Synced Accounts</h2>
            <p className="mt-1 text-sm text-[#475c50]">
              Every newly registered customer account and admin account is automatically synced
              here with their live order totals.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#f4f8f5] text-xs uppercase tracking-wider text-[#475c50]">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Orders</th>
                  <th className="px-5 py-3">Total Order Value</th>
                  <th className="px-5 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebf1ec]">
                {data.accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-[#fafbf8]">
                    <td className="px-5 py-3.5 font-semibold">{acc.name}</td>
                    <td className="px-5 py-3.5 text-[#475c50]">{acc.email}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          acc.role === 'admin'
                            ? 'bg-[#113f32] text-[#f5d17a]'
                            : 'bg-[#e8f2eb] text-[#20583f]'
                        }`}
                      >
                        {acc.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold">{acc.orderCount}</td>
                    <td className="px-5 py-3.5 font-semibold">{money.format(acc.totalSpent)}</td>
                    <td className="px-5 py-3.5 text-xs text-[#475c50]">
                      {dateFmt.format(new Date(acc.createdAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Catalog & Hubs Tab */}
      {tab === 'catalog' && (
        <section className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddProduct}
            className="space-y-3 rounded-2xl border border-[#dfe9e1] bg-white p-5 lg:col-span-1"
          >
            <h2 className="text-lg font-bold">Add Marketplace Product</h2>
            <label className="block text-xs font-semibold text-[#475c50]">
              Product Name
              <input
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] px-3 text-sm text-[#142c23]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-[#475c50]">
                SKU
                <input
                  required
                  placeholder="OS-NEW-007"
                  value={prodSku}
                  onChange={(e) => setProdSku(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] px-3 text-sm text-[#142c23]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#475c50]">
                Price (PHP)
                <input
                  required
                  type="number"
                  min={1}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] px-3 text-sm text-[#142c23]"
                />
              </label>
            </div>
            <label className="block text-xs font-semibold text-[#475c50]">
              Vendor
              <select
                value={prodVendorId}
                onChange={(e) => setProdVendorId(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] bg-white px-3 text-sm text-[#142c23]"
              >
                {data.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.province})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#475c50]">
              Category
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value as ProductCategory)}
                className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] bg-white px-3 text-sm text-[#142c23]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-[#475c50]">
              Image URL (optional)
              <input
                placeholder="/products/benguet-arabica.jpg or https://..."
                value={prodImage}
                onChange={(e) => setProdImage(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-lg border border-[#ccd7d0] px-3 text-sm text-[#142c23]"
              />
            </label>
            <label className="block text-xs font-semibold text-[#475c50]">
              Description
              <textarea
                required
                rows={3}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#ccd7d0] p-3 text-sm text-[#142c23]"
              />
            </label>
            {prodMsg && <p className="rounded-lg bg-[#e8f2eb] p-2.5 text-xs font-semibold text-[#155240]">{prodMsg}</p>}
            <button
              type="submit"
              className="min-h-11 w-full rounded-lg bg-[#155240] px-4 text-sm font-bold text-white hover:bg-[#0b382b]"
            >
              Publish Product
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {data.products.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfe9e1] bg-white p-4"
              >
                <div>
                  <p className="text-xs font-bold uppercase text-[#216449]">
                    {p.sku} · {p.category}
                  </p>
                  <h3 className="font-bold">{p.name}</h3>
                  <p className="text-xs text-[#475c50]">
                    {p.vendor} ({p.province}) · <strong>{money.format(p.price)}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                      p.status === 'approved'
                        ? 'bg-[#dcfce7] text-[#14532d]'
                        : 'bg-[#f3f4f6] text-[#4b5563]'
                    }`}
                  >
                    {p.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleProductStatus(p)}
                    className="min-h-9 rounded-lg border border-[#ccd7d0] px-3 text-xs font-semibold hover:bg-[#eaf3eb]"
                  >
                    {p.status === 'approved' ? 'Retire' : 'Approve'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
