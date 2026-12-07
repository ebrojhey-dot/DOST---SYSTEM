import { redirect } from 'next/navigation'
import { appAuth } from '@/lib/app-auth'
import {
  getActiveHubs,
  getAllAccounts,
  getAllOrders,
  getAllProducts,
  getAllVendors,
  getStorageMode,
} from '@/lib/db'
import { logout } from '../login/actions'
import AdminDashboard from './admin-dashboard'

export const metadata = { title: 'Admin Staff Portal | oneSTore.ph 2.0' }
export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const user = await appAuth.currentUser()
  if (!user) {
    redirect('/login')
  }

  if (user.role !== 'admin') {
    return (
      <main className="min-h-screen bg-[#fafbf8] px-5 py-12 text-[#142c23]">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#dfe9e1] bg-white p-8 text-center">
          <h1 className="text-2xl font-extrabold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-[#475c50]">
            You are currently signed in as customer <strong>{user.email}</strong>. Log out and
            sign in with the Admin account (<code>admin@onestore.ph</code> /{' '}
            <code>Admin123456!</code>) to access the Admin Portal.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <a
              href="/account"
              className="inline-flex min-h-11 items-center rounded-lg border border-[#ccd7d0] px-4 text-sm font-semibold"
            >
              My Orders
            </a>
            <form action={logout}>
              <button className="min-h-11 rounded-lg bg-[#155240] px-4 text-sm font-semibold text-white hover:bg-[#0b382b]">
                Switch to Admin Account
              </button>
            </form>
          </div>
        </div>
      </main>
    )
  }

  const [orders, accounts, products, vendors, hubs] = await Promise.all([
    getAllOrders(),
    getAllAccounts(),
    getAllProducts(),
    getAllVendors(),
    getActiveHubs(),
  ])

  const initialData = {
    syncedAt: new Date().toISOString(),
    storageMode: getStorageMode(),
    orders,
    accounts,
    products,
    vendors,
    hubs,
  }

  return (
    <main className="min-h-screen bg-[#fafbf8] px-5 py-8 text-[#142c23]">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-[#155240]"
          >
            ← Back to Marketplace
          </a>
          <div className="flex items-center gap-2">
            <a
              href="/account"
              className="inline-flex min-h-11 items-center rounded-lg border border-[#ccd7d0] bg-white px-4 text-sm font-semibold"
            >
              Customer View
            </a>
            <form action={logout}>
              <button className="min-h-11 rounded-lg border border-[#ccd7d0] bg-white px-4 text-sm font-semibold">
                Log out
              </button>
            </form>
          </div>
        </div>

        <header className="my-6 rounded-2xl bg-[#113f32] p-7 text-white">
          <p className="text-xs font-bold uppercase tracking-widest text-[#f5d17a]">
            DOST oneSTore.ph 2.0 · Operations Portal
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Admin Account & Order Sync Dashboard
          </h1>
          <p className="mt-2 text-sm text-[#e4f3ea]">
            Signed in as <strong>{user.name}</strong> ({user.email}). All customer registrations
            and orders automatically sync here in real time.
          </p>
        </header>

        <AdminDashboard initialData={initialData} />
      </div>
    </main>
  )
}
