import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import { getCustomerOrders } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const user = await appAuth.currentUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }

  const orders = await getCustomerOrders(user.id)
  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    orders,
  })
}
