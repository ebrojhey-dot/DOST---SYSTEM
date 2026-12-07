import LoginForm from './form'

export const metadata = { title: 'Log in or sign up | oneSTore.ph' }

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#fafbf8] px-5 py-8 text-[#142c23] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <a
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-[#155240] focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          ← Back to marketplace
        </a>
        <div className="mt-5 grid overflow-hidden rounded-3xl border border-[#dfe9e1] bg-white shadow-sm lg:grid-cols-2">
          <aside className="flex flex-col justify-between bg-[#113f32] p-8 text-white sm:p-12">
            <div>
              <p className="text-sm font-bold tracking-widest text-[#f5d17a]">ONESTORE.PH 2.0</p>
              <p className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Shop local.
                <br />
                Track your orders.
              </p>
              <p className="mt-4 max-w-sm leading-relaxed text-[#eff7f1]">
                Sign in with a customer account to place orders, or log in with the Admin account
                to manage all synced accounts and incoming orders.
              </p>
            </div>
            <div className="mt-8 rounded-2xl bg-[#184f3f] p-4 text-xs leading-6 text-[#e4f3ea]">
              <p className="font-bold uppercase tracking-wider text-[#f5d17a]">
                Local Default Accounts
              </p>
              <p className="mt-1">
                <strong>Admin:</strong> admin@onestore.ph / Admin123456!
              </p>
              <p>
                <strong>Customer:</strong> juan@example.ph / Customer123456!
              </p>
            </div>
          </aside>
          <section className="p-7 sm:p-10">
            <h1 className="text-3xl font-extrabold tracking-tight">Account Sign In</h1>
            <p className="mb-6 mt-2 text-sm text-[#475c50]">
              Customers are redirected to My Orders; Admins go directly to the Admin Portal.
            </p>
            <LoginForm />
            <a
              href="/admin"
              className="mt-4 inline-flex min-h-11 items-center rounded text-sm font-semibold text-[#155240] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Open Admin Staff Portal →
            </a>
          </section>
        </div>
      </div>
    </main>
  )
}
