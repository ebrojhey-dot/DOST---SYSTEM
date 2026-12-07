import { redirect } from 'next/navigation'
import { appAuth } from '@/lib/app-auth'
import { getCustomerOrders } from '@/lib/db'
import { logout } from '../login/actions'
import OrdersLive from './orders-live'

export const metadata = { title: 'My orders | oneSTore.ph' }

export default async function AccountPage() {
  const user = await appAuth.currentUser()
  if (!user) redirect('/login')

  const orders = await getCustomerOrders(user.id)

  return (
    <main className="min-h-screen bg-[#fafbf8] px-5 py-8 text-[#142c23]">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="/#marketplace"
            className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-[#155240] focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            ← Marketplace
          </a>
          <div className="flex items-center gap-2">
            {user.role === 'admin' && (
              <a
                href="/admin"
                className="inline-flex min-h-11 items-center rounded-lg bg-[#155240] px-4 text-sm font-semibold text-white hover:bg-[#0b382b]"
              >
                Admin Portal
              </a>
            )}
            <form action={logout}>
              <button className="min-h-11 rounded-lg border border-[#ccd7d0] bg-white px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4">
                Log out
              </button>
            </form>
          </div>
        </div>
        <header className="my-6 rounded-2xl bg-[#113f32] p-7 text-white">
          <p className="break-words text-sm font-semibold text-[#f5d17a]">
            Welcome, {user.name} ({user.email})
          </p>
          <h1 className="mt-2 text-4xl font-extrabold tracking-tight">My orders</h1>
          <p className="mt-2 text-sm text-[#e4f3ea]">
            Review your order requests and see live fulfillment updates synced from the Admin
            Portal.
          </p>
        </header>
        <OrdersLive initialOrders={orders} />
      </div>
    </main>
  )
}
