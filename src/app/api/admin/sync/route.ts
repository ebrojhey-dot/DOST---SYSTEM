import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import {
  getActiveHubs,
  getAllAccounts,
  getAllOrders,
  getAllProducts,
  getAllVendors,
} from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await appAuth.currentUser()
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const orders = getAllOrders()
  const accounts = getAllAccounts()
  const products = getAllProducts()
  const vendors = getAllVendors()
  const hubs = getActiveHubs()

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    orders,
    accounts,
    products,
    vendors,
    hubs,
  })
}
