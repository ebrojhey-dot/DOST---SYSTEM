'use client'

import { useEffect, useState } from 'react'
import type { OrderRecord } from '@/lib/db'

const money = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })
const dateFmt = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
})

const statusStyles: Record<OrderRecord['status'], string> = {
  submitted: 'bg-[#e8f2eb] text-[#20583f]',
  confirmed: 'bg-[#e2effb] text-[#174a7e]',
  packing: 'bg-[#fef3d6] text-[#82550b]',
  dispatched: 'bg-[#ede9fe] text-[#4c2889]',
  delivered: 'bg-[#dcfce7] text-[#14532d]',
  cancelled: 'bg-[#fee2e2] text-[#991b1b]',
}

export default function OrdersLive({ initialOrders }: { initialOrders: OrderRecord[] }) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders)
  const [syncedAt, setSyncedAt] = useState<string>('')

  useEffect(() => {
    let active = true
    const poll = async () => {
      try {
        const res = await fetch('/api/account/orders', { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { orders: OrderRecord[]; syncedAt: string }
        if (active) {
          setOrders(data.orders)
          setSyncedAt(data.syncedAt)
        }
      } catch {
        // Ignore transient network errors during polling
      }
    }

    const id = setInterval(poll, 4000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [])

  if (orders.length === 0) {
    return (
      <section className="rounded-2xl border border-[#dfe9e1] bg-white p-7">
        <h2 className="text-lg font-bold">No order requests yet</h2>
        <p className="mt-2 text-sm text-[#475c50]">
          Browse the marketplace and open a product to request your first order. Every order
          syncs immediately with the Admin Portal.
        </p>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#475c50]">
        <span className="inline-flex items-center gap-2 font-semibold text-[#155240]">
          <span className="size-2 rounded-full bg-[#22c55e]" />
          Live sync with Admin Portal
        </span>
        {syncedAt && <span>Updated {dateFmt.format(new Date(syncedAt))}</span>}
      </div>

      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id} className="rounded-2xl border border-[#dfe9e1] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{order.productName}</h2>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#475c50]">
                  {order.productCategory}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyles[order.status]}`}
              >
                {order.status}
              </span>
            </div>
            <p className="mt-2 break-words text-sm text-[#475c50]">
              <strong>{order.reference}</strong> · {dateFmt.format(new Date(order.createdAt))} ·
              Destination: {order.destination}
            </p>
            <p className="mt-2 text-sm">
              Quantity: <strong>{order.quantity}</strong> · Item subtotal:{' '}
              <strong>{money.format(order.unitPrice * order.quantity)}</strong>
            </p>
            {(order.assignedHubName || order.suggestedHubName) && (
              <p className="mt-1 text-sm text-[#475c50]">
                Fulfillment hub:{' '}
                <strong>{order.assignedHubName ?? `${order.suggestedHubName} (suggested)`}</strong>
              </p>
            )}
            {order.trackingReference && (
              <p className="mt-2 break-words rounded-lg bg-[#f4f8f5] px-3 py-2 text-sm font-medium text-[#113f32]">
                Tracking reference: {order.trackingReference}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
