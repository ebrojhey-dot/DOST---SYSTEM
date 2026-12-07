import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import { updateProductStatus } from '@/lib/db'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await appAuth.currentUser()
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  const { id } = await context.params
  const productId = Number(id)
  if (!Number.isSafeInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 })
  }

  const body = (await request.json()) as { status?: 'pending' | 'approved' | 'retired' }
  if (!body.status || !['pending', 'approved', 'retired'].includes(body.status)) {
    return NextResponse.json({ error: 'Invalid status.' }, { status: 400 })
  }

  const updated = await updateProductStatus(productId, body.status)
  if (!updated) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 })
  }

  return NextResponse.json({ product: updated })
}
