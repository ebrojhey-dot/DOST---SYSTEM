import { NextResponse } from 'next/server'
import { appAuth } from '@/lib/app-auth'
import { createProduct, type ProductCategory } from '@/lib/db'

const CATEGORIES = new Set<ProductCategory>([
  'Pantry & Snacks',
  'Coffee & Cacao',
  'Crafts & Home',
  'Wellness',
  'Gifts & Bundles',
])

export async function POST(request: Request) {
  const user = await appAuth.currentUser()
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 })
  }

  try {
    const body = (await request.json()) as {
      name?: string
      sku?: string
      vendorId?: number
      category?: ProductCategory
      price?: number
      description?: string
      image?: string
    }

    const name = String(body.name ?? '').trim()
    const sku = String(body.sku ?? '').trim().toUpperCase()
    const vendorId = Number(body.vendorId)
    const price = Number(body.price)
    const description = String(body.description ?? '').trim()
    const image = typeof body.image === 'string' ? body.image.trim() : ''
    const category = body.category

    if (
      !name ||
      !sku ||
      !Number.isSafeInteger(vendorId) ||
      !category ||
      !CATEGORIES.has(category) ||
      !Number.isFinite(price) ||
      price < 1 ||
      !description
    ) {
      return NextResponse.json({ error: 'Complete all product fields with valid values.' }, { status: 400 })
    }

    const product = await createProduct({
      name,
      sku,
      vendorId,
      category,
      price,
      description,
      image: image || null,
      status: 'approved',
    })

    return NextResponse.json({ product }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not create product.'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
