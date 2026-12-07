import { connection } from 'next/server'
import Market from './market'
import { appAuth } from '@/lib/app-auth'
import { getActiveHubs, getActiveVendorCount, getApprovedProducts } from '@/lib/db'

export const metadata = {
  title: 'oneSTore.ph 2.0 | The Philippine MSME Marketplace',
  description: 'Discover Filipino products, local makers, and regional fulfillment hubs.',
}

export default async function HomePage() {
  await connection()
  const [products, hubs, vendorCount, user] = await Promise.all([
    Promise.resolve(getApprovedProducts()),
    Promise.resolve(getActiveHubs()),
    Promise.resolve(getActiveVendorCount()),
    appAuth.currentUser(),
  ])

  return (
    <Market
      signedIn={Boolean(user)}
      userName={user?.name ?? null}
      isAdmin={user?.role === 'admin'}
      vendors={vendorCount}
      hubs={hubs.map(({ id, name, province, region }) => ({ id, name, province, region }))}
      products={products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        description: p.description,
        price: p.price,
        vendor: p.vendor,
        province: p.province,
        image: p.image,
      }))}
    />
  )
}
