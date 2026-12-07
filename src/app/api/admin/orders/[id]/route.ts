import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import { updateOrderRequest, type OrderStatus } from '@/lib/db'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await appAuth.currentUser()
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const { id } = await context.params
  const orderId = Number(id)
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 })
  }

  try {
    const body = (await request.json()) as {
      status?: OrderStatus
      assignedHubId?: number | null
      trackingReference?: string
    }

    const updated = await updateOrderRequest(orderId, {
      status: body.status,
      assignedHubId:
        body.assignedHubId === null || body.assignedHubId === undefined
          ? body.assignedHubId
          : Number(body.assignedHubId),
      trackingReference:
        typeof body.trackingReference === 'string' ? body.trackingReference : undefined,
    })

    if (!updated) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 })
    }

    return NextResponse.json({ order: updated })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to update order.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
