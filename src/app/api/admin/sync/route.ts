import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import {
  getActiveHubs,
  getAllAccounts,
  getAllOrders,
  getAllProducts,
  getAllVendors,
  getStorageMode,
} from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await appAuth.currentUser()
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const [orders, accounts, products, vendors, hubs] = await Promise.all([
    getAllOrders(),
    getAllAccounts(),
    getAllProducts(),
    getAllVendors(),
    getActiveHubs(),
  ])

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    storageMode: getStorageMode(),
    orders,
    accounts,
    products,
    vendors,
    hubs,
  })
}
