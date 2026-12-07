'use client'

import Image from 'next/image'
import { useActionState, useRef, useState } from 'react'
import type { HubRecord, ProductCategory } from '@/lib/db'
import { requestOrder } from './order'

const icons = {
  bag: 'M5 8h14l2 13H3L5 8Zm4 0V6a3 3 0 0 1 6 0v2',
  search: 'm21 21-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-10 2 2 4-4',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  box: 'm3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10M7 4l10 6',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  food: 'M5 3v7a3 3 0 0 0 6 0V3M8 3v18m11 0V3c-3 2-4 5-4 9h4',
  cup: 'M3 7h15v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-7-7V7Zm15 1h2a2 2 0 0 1 0 4h-2M3 22h17M8 2v2m5-2v2',
  leaf: 'M4 20 18 6M5 16C0 7 9 3 21 3c0 11-5 20-14 15',
  gift: 'M3 8h18v5H3zm2 5v8h14v-8M12 8v13m0-13C2 8 6-2 12 8Zm0 0c10 0 6-10 0 0Z',
}
type IconName = keyof typeof icons
function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  )
}

const categories: [string, IconName][] = [
  ['All Products', 'grid'],
  ['Pantry & Snacks', 'food'],
  ['Coffee & Cacao', 'cup'],
  ['Crafts & Home', 'box'],
  ['Wellness', 'leaf'],
  ['Gifts & Bundles', 'gift'],
]

type Listing = {
  id: number
  name: string
  category: ProductCategory
  description: string
  price: number
  vendor: string
  province: string
  image?: string | null
}

const money = (n: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n)
const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#288061]'
const primary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#155240] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b382b] ${focus}`
const input = `min-h-11 w-full rounded-lg border border-[#ccd7d0] bg-white px-3 ${focus}`

function OrderForm({ product, signedIn }: { product: Listing; signedIn: boolean }) {
  const [result, action, pending] = useActionState(requestOrder.bind(null, product.id), {
    message: '',
    success: false,
  })
  const [quantity, setQuantity] = useState(1)
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-[#2d6857]">
        {product.vendor} {product.province && `· ${product.province}`}
      </p>
      <h2 id="order-title" className="text-2xl font-bold">
        {product.name}
      </h2>
      <p className="text-sm leading-relaxed">{product.description}</p>
      <p className="text-lg font-bold">
        {money(product.price)} <span className="text-sm font-normal">per unit</span>
      </p>
      {result.message && (
        <div
          role="status"
          className={`space-y-2 break-words rounded-lg p-3 text-sm ${
            result.success ? 'bg-[#e7f1ec] text-[#113f32]' : 'bg-[#fff0ec] text-[#812f20]'
          }`}
        >
          <p>{result.message}</p>
          {result.success && (
            <a href="/account" className="inline-block font-semibold underline underline-offset-4">
              View in My Orders →
            </a>
          )}
        </div>
      )}
      {!signedIn && (
        <div className="space-y-3">
          <p className="text-sm">Log in or create a customer account to request this item.</p>
          <a className={primary} href="/login">
            Log in or sign up
          </a>
        </div>
      )}
      {signedIn && !result.success && (
        <form action={action} className="space-y-3">
          <label className="block text-sm font-semibold">
            Delivery city / province
            <input name="destination" required maxLength={180} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Quantity
            <input
              name="quantity"
              type="number"
              required
              min={1}
              max={99}
              value={quantity || ''}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className={input}
            />
          </label>
          <p className="text-sm">
            Estimated item subtotal: <strong>{money(product.price * quantity)}</strong>. Orders
            sync immediately with the DOST Admin Portal for hub assignment and fulfillment.
          </p>
          <button className={primary} disabled={pending}>
            {pending ? 'Submitting…' : 'Submit order request'}
          </button>
        </form>
      )}
    </div>
  )
}

function ProductImage({ product }: { product: Listing }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="relative flex aspect-[4/3] items-center justify-center bg-[#e8f0e8] text-[#37745d]">
      <Icon name={categories.find(([c]) => c === product.category)?.[1] ?? 'box'} size={58} />
      {product.image && !failed && (
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 100vw, 300px"
          className="object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  )
}

export default function Market({
  products,
  hubs,
  vendors,
  signedIn,
  userName,
  isAdmin,
}: {
  products: Listing[]
  hubs: Pick<HubRecord, 'id' | 'name' | 'region' | 'province'>[]
  vendors: number
  signedIn: boolean
  userName: string | null
  isAdmin: boolean
}) {
  const [category, setCategory] = useState('All Products')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('name')
  const [selected, setSelected] = useState<Listing>()
  const dialog = useRef<HTMLDialogElement>(null)
  const visible = products
    .filter(
      (p) =>
        (category === 'All Products' || p.category === category) &&
        `${p.name} ${p.vendor} ${p.province} ${p.category}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : a.name.localeCompare(b.name),
    )

  return (
    <div className="min-h-screen bg-[#fafbf8] text-[#142c23]">
      <div className="bg-[#113f32] px-4 py-2 text-center text-[13px] font-medium text-white">
        Philippine MSME Marketplace <span className="mx-2 text-[#a9d4bf]">•</span> Live Local Backend Sync
      </div>
      <header className="border-b border-[#e1e8e0] bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-7 px-5 py-3 lg:px-10">
          <a href="#" className={`flex min-h-11 items-center gap-3 ${focus}`}>
            <span className="grid size-10 place-items-center rounded-xl bg-[#155240] text-white">
              <Icon name="bag" />
            </span>
            <span className="text-[25px] font-extrabold tracking-tight">
              oneSTore<span className="text-[#3a795e]">.ph</span>
            </span>
            <span className="rounded-full bg-[#e8f2eb] px-2 py-1 text-xs font-bold text-[#20583f]">
              2.0
            </span>
          </a>
          <nav
            aria-label="Primary"
            className="order-last flex w-full flex-wrap items-center gap-x-6 text-sm font-semibold md:order-none md:w-auto"
          >
            <a className={`flex min-h-11 items-center text-[#20664d] ${focus}`} href="#marketplace">
              Marketplace
            </a>
            <a className={`flex min-h-11 items-center ${focus}`} href="#hubs">
              Regional Hubs
            </a>
            <a className={`flex min-h-11 items-center ${focus}`} href="#about">
              About
            </a>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <a
                href="/admin"
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#155240] px-3 text-sm font-semibold text-white hover:bg-[#0b382b] ${focus}`}
              >
                <Icon name="shield" size={17} /> Admin Portal
              </a>
            )}
            <a
              href={signedIn ? '/account' : '/login'}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#d7e3d9] px-3 text-sm font-semibold ${focus}`}
            >
              <Icon name="bag" size={17} />{' '}
              {signedIn ? (userName ? `${userName} · Orders` : 'My orders') : 'Log in / Sign up'}
            </a>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1320px] px-5 pt-7 lg:px-10">
        <section className="relative isolate flex min-h-[420px] items-center overflow-hidden rounded-[26px] bg-[#10382b] px-7 py-12 text-white sm:px-14">
          <Image
            src="/market-hero.png"
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover object-center"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#092d22] via-[#092d22]/85 to-[#092d22]/5" />
          <div className="max-w-[580px]">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#204f3d] px-3 py-2 text-xs font-bold tracking-[.15em] text-[#e2f5e8]">
              <span className="size-2 rounded-full bg-[#f4ca68]" /> THE PHILIPPINE MSME MARKETPLACE
            </p>
            <h1 className="text-5xl font-extrabold leading-[.99] tracking-[-.055em] sm:text-7xl">
              Local roots.
              <br />
              <span className="text-[#f5d17a]">National reach.</span>
            </h1>
            <p className="mt-5 max-w-[440px] text-base leading-7 text-[#eef6ee]">
              Discover Filipino-made goods from regional enterprises and cooperatives. Shop by
              category and request an order directly through oneSTore.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#marketplace"
                className={`inline-flex min-h-11 items-center gap-3 rounded-lg bg-[#f4cc72] px-5 text-sm font-bold text-[#1b2f22] ${focus}`}
              >
                Explore marketplace <Icon name="arrow" size={17} />
              </a>
              <a
                href="#hubs"
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/60 bg-[#153f32] px-5 text-sm font-bold ${focus}`}
              >
                <Icon name="pin" size={17} /> Find a hub
              </a>
            </div>
          </div>
        </section>
        <div className="my-6 grid divide-y divide-[#dfe9e1] rounded-2xl border border-[#dfe9e1] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          {(
            [
              ['shield', 'Product review', 'Safety, packaging and labeling checks'],
              [
                'pin',
                'Regional fulfillment',
                `${hubs.length} active ${hubs.length === 1 ? 'hub' : 'hubs'} in the portal`,
              ],
              [
                'bag',
                'Filipino enterprises',
                `${vendors} active ${vendors === 1 ? 'maker' : 'makers'} and growing`,
              ],
            ] as const
          ).map(([icon, title, description]) => (
            <div key={title} className="flex items-center gap-4 px-6 py-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e9f3eb] text-[#216449]">
                <Icon name={icon} />
              </span>
              <div>
                <p className="font-bold">{title}</p>
                <p className="text-sm text-[#475c50]">{description}</p>
              </div>
            </div>
          ))}
        </div>
        <section id="marketplace" className="scroll-mt-5 pb-12 pt-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold tracking-[.18em] text-[#216449]">SHOP LOCAL</p>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                Explore the marketplace
              </h2>
              <p className="mt-2 text-sm text-[#475c50]">
                Find regional specialties and everyday goods made by Filipino MSMEs.
              </p>
            </div>
            <label
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg border border-[#ccd7d0] bg-white px-3 text-[#475c50] focus-within:ring-2 focus-within:ring-[#288061] sm:w-80`}
            >
              <Icon name="search" size={18} />
              <input
                aria-label="Search products or makers"
                placeholder="Search products or makers"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="min-h-11 min-w-0 flex-1 text-sm outline-none"
              />
            </label>
          </div>
          <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map(([name, icon]) => (
              <button
                key={name}
                aria-pressed={category === name}
                onClick={() => setCategory(name)}
                className={`flex min-h-[70px] items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold ${focus} ${
                  category === name
                    ? 'border-[#155240] bg-[#155240] text-white'
                    : 'border-[#dfe9e1] bg-white text-[#234a3c] hover:bg-[#eaf3eb]'
                }`}
              >
                <Icon name={icon} size={19} />
                {name}
              </button>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-[#475c50]">
              {visible.length} {visible.length === 1 ? 'product' : 'products'}
            </p>
            <label className="flex items-center gap-2 text-sm font-semibold">
              Sort by{' '}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className={`min-h-11 rounded-lg border border-[#ccd7d0] bg-white px-3 ${focus}`}
              >
                <option value="name">Name</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
              </select>
            </label>
          </div>
          {!visible.length ? (
            <div className="rounded-xl border border-[#dfe9e1] bg-white p-8 text-center">
              <p className="font-bold">
                {products.length ? 'No matching products' : 'The catalog is being prepared'}
              </p>
              <p className="mt-2 text-sm text-[#475c50]">
                {products.length
                  ? 'Try a different category or search term.'
                  : 'Products appear here after staff complete the listing review.'}
              </p>
              {products.length > 0 && (
                <button
                  className={`${primary} mt-4`}
                  onClick={() => {
                    setCategory('All Products')
                    setQuery('')
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visible.map((p) => (
                <article
                  key={p.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#dfe9e1] bg-white"
                >
                  <ProductImage product={p} />
                  <div className="flex flex-1 flex-col items-start p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#216449]">
                      {p.category}
                    </p>
                    <h3 className="mt-2 text-lg font-bold">{p.name}</h3>
                    <p className="mt-1 text-sm text-[#475c50]">
                      {p.vendor} {p.province && `· ${p.province}`}
                    </p>
                    <div className="mt-auto flex w-full flex-wrap items-center justify-between gap-2 pt-4">
                      <strong>{money(p.price)}</strong>
                      <button
                        className={primary}
                        onClick={() => {
                          setSelected(p)
                          dialog.current?.showModal()
                        }}
                      >
                        View item <Icon name="arrow" size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="hubs" className="scroll-mt-5 rounded-2xl bg-[#eaf2ec] p-7 sm:p-10">
          <p className="text-xs font-bold tracking-[.18em] text-[#216449]">FULFILLMENT NETWORK</p>
          <h2 className="mt-2 text-3xl font-bold">Regional hubs</h2>
          <p className="mt-2 text-sm text-[#475c50]">
            Hubs help staff coordinate inventory and fulfillment with participating makers.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hubs.map((h) => (
              <div key={h.id} className="flex items-center gap-3 rounded-xl bg-white p-4">
                <Icon name="pin" />
                <div>
                  <h3 className="font-bold">{h.name}</h3>
                  <p className="text-sm text-[#475c50]">
                    {h.province} · {h.region}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {!hubs.length && <p className="text-sm">No active hubs are listed yet.</p>}
        </section>
        <section id="about" className="scroll-mt-5 py-12">
          <h2 className="text-2xl font-bold">About oneSTore.ph 2.0</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-[#475c50]">
            A marketplace and fulfillment portal inspired by DOST’s oneSTore.ph initiative. All
            customer accounts and submitted order requests are stored in the local SQLite database
            and synced directly with the Staff Admin Portal.
          </p>
        </section>
      </main>
      <footer className="bg-[#113f32] px-5 py-4 text-center text-sm text-white">
        oneSTore.ph 2.0 <span className="mx-2">·</span> Philippine MSME Marketplace{' '}
        <span className="mx-2">·</span>{' '}
        <a
          href="/admin"
          className={`inline-flex min-h-11 items-center underline underline-offset-4 ${focus}`}
        >
          Admin Staff Portal
        </a>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="order-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,520px)] rounded-2xl bg-white p-6 text-[#142c23] shadow-xl backdrop:bg-black/60"
        onClose={() => setSelected(undefined)}
      >
        <div className="mb-3 flex justify-end">
          <button
            autoFocus
            className={`min-h-11 rounded-lg border border-[#ccd7d0] px-4 text-sm font-bold ${focus}`}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        {selected && <OrderForm key={selected.id} product={selected} signedIn={signedIn} />}
      </dialog>
    </div>
  )
}
