import { Check, ExternalLink, FileText, FolderTree, LayoutDashboard, Lock, LogOut, MessageSquareQuote, Package, Pencil, Plus, Receipt, Ticket, Trash2, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import type { AdminStats, Category, Coupon, Order, OrderStatus, Review } from '../../shared/types'
import { ORDER_STATUSES } from '../../shared/types'
import { api } from '../lib/api'
import { useStore } from '../lib/store'
import { cx } from '../lib/cx'
import { errorMessage, formatDate, formatDateTime, money } from '../lib/format'
import { useSeo } from '../lib/seo'
import { ProductPlaceholder } from '../components/Placeholder'
import { Button, Field, Modal, Spinner, Stars, StatusPill } from '../components/ui'
import { AdminCalls, AdminReturns } from './Phase6Admin'
import { AdminContent } from './AdminContent'
import { AdminProducts } from './AdminProducts'
import { AdminCard, ImageUploadButton, adminInput, adminTextarea } from './parts'

type TabKey = 'overview' | 'products' | 'categories' | 'orders' | 'customers' | 'coupons' | 'reviews' | 'content' | 'calls'

const TABS: { key: TabKey; label: string; icon: typeof Package }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'categories', label: 'Categories', icon: FolderTree },
  { key: 'orders', label: 'Orders', icon: Receipt },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'coupons', label: 'Coupons', icon: Ticket },
  { key: 'reviews', label: 'Reviews', icon: MessageSquareQuote },
  { key: 'calls', label: 'Calls & returns', icon: FileText },
  { key: 'content', label: 'Website content', icon: FileText },
]

function AdminBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/92 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="HOTS storefront">
          <span className="font-display text-[26px] leading-none tracking-[0.18em]">HOTS</span>
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-accent">Admin</span>
        </Link>
        {children}
      </div>
    </header>
  )
}

function GateCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-card border border-line bg-surface p-8 text-center sm:p-10">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-surface-2 text-accent">{icon}</span>
      <h1 className="font-display mt-5 text-[38px] leading-none">{title}</h1>
      {children}
    </div>
  )
}

export function Admin() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [tab, setTab] = useState<TabKey>('overview')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useSeo('Admin Dashboard')

  useEffect(() => {
    api<{ isAdmin: boolean }>('/api/admin/me')
      .then((r) => setIsAdmin(r.isAdmin))
      .catch(() => setIsAdmin(false))
  }, [])

  async function signIn(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/api/admin/login', { method: 'POST', json: { password } })
      setPassword('')
      setIsAdmin(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {})
    setIsAdmin(false)
  }

  const backLink = (
    <Link to="/" className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[12.5px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
      <ExternalLink className="size-4" /> View store
    </Link>
  )

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-bg">
        <AdminBar>{backLink}</AdminBar>
        <div className="px-5">
          {isAdmin === null ? (
            <div className="flex justify-center py-28"><Spinner /></div>
          ) : (
            <GateCard icon={<Lock className="size-6" strokeWidth={1.5} />} title="Admin sign in">
              <form onSubmit={signIn} className="mt-7">
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Admin password" aria-label="Admin password" autoComplete="current-password" required className={adminInput} />
                {error && <p className="mt-3 text-[13px] text-[#a03325]">{error}</p>}
                <Button type="submit" loading={busy} size="lg" className="mt-4 w-full">Sign in</Button>
              </form>
            </GateCard>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg">
      <AdminBar>
        <div className="flex items-center gap-1">
          {backLink}
          <button type="button" onClick={() => void signOut()} className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[12.5px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </AdminBar>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-6 sm:px-8 lg:flex-row lg:gap-8 lg:py-8">
        <aside className="lg:w-[212px] lg:shrink-0">
          <nav className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none lg:sticky lg:top-24 lg:flex-col lg:overflow-visible" aria-label="Admin sections">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={tab === key ? 'page' : undefined}
                className={cx('inline-flex h-10 shrink-0 items-center gap-2.5 rounded-control px-3 text-left text-[13px] font-medium transition-colors', tab === key ? 'bg-ink text-ivory' : 'text-muted hover:bg-surface-2 hover:text-fg')}
              >
                <Icon className="size-4" strokeWidth={1.6} />
                {label}
              </button>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1">
          {tab === 'overview' && <><LaunchCheck /><OverviewTab /></>}
          {tab === 'products' && <AdminProducts />}
          {tab === 'categories' && <CategoriesTab />}
          {tab === 'orders' && <OrdersTab />}
          {tab === 'customers' && <CustomersTab />}
          {tab === 'coupons' && <CouponsTab />}
          {tab === 'reviews' && <ReviewsTab />}
          {tab === 'calls' && <><AdminCalls /><AdminReturns /></>}
          {tab === 'content' && <AdminContent />}
        </main>
      </div>
    </div>
  )
}

/* ------------------------------ overview ------------------------------ */

function LaunchCheck() {
  const [checks, setChecks] = useState<{ label: string; ok: boolean; hint: string }[]>([])
  useEffect(() => {
    api<{ checks: { label: string; ok: boolean; hint: string }[] }>('/api/admin/launch-check').then((r) => setChecks(r.checks)).catch(() => {})
  }, [])
  const pending = checks.filter((c) => !c.ok)
  if (!pending.length) return null
  return (
    <div className="mb-6 rounded-control border border-current/15 px-4 py-3 text-[13.5px]">
      <p className="font-medium">Launch se pehle {pending.length} kaam baaki</p>
      <ul className="mt-2 list-disc pl-5 text-muted">
        {pending.map((c) => <li key={c.label}>{c.label} ({c.hint})</li>)}
      </ul>
    </div>
  )
}

function OverviewTab() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<{ stats: AdminStats }>('/api/admin/stats')
      .then((res) => setStats(res.stats))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  if (error) return <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">{error}</p>
  if (!stats) {
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    )
  }

  const maxRevenue = Math.max(1, ...stats.salesByDay.map((d) => d.revenue))
  const cards = [
    { label: 'Total revenue', value: money(stats.revenue), note: 'All confirmed, non-cancelled orders' },
    { label: 'Orders', value: String(stats.orders), note: `${stats.pendingOrders} awaiting fulfilment` },
    { label: 'Customers', value: String(stats.customers), note: 'Accounts and unique buyers' },
    { label: 'Live products', value: String(stats.products), note: 'In your catalogue' },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] leading-none">Overview</h1>
        <p className="mt-1.5 text-[13px] text-muted">A live snapshot of your store. Data updates as orders come in.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-card border border-line bg-surface p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">{c.label}</p>
            <p className="font-display mt-2 text-[36px] leading-none tabular-nums">{c.value}</p>
            <p className="mt-2 text-[11.5px] text-faint">{c.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <AdminCard title="Sales — last 7 days" description="Revenue from non-cancelled orders, by day.">
          <div className="flex h-48 items-end gap-2 sm:gap-3">
            {stats.salesByDay.map((d) => {
              const pct = Math.round((d.revenue / maxRevenue) * 100)
              const label = new Date(`${d.day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })
              return (
                <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${d.day}: ${money(d.revenue)} from ${d.orders} orders`}>
                  <span className="text-[10.5px] tabular-nums text-muted">{d.revenue > 0 ? money(d.revenue) : ''}</span>
                  <div className="w-full max-w-[46px] rounded-t-[6px] bg-ink/85 transition-all duration-500 hover:bg-accent" style={{ height: `${Math.max(3, pct)}%` }} aria-label={`${label}: ${money(d.revenue)}`} />
                  <span className="text-[11px] text-muted">{label}</span>
                </div>
              )
            })}
          </div>
          {stats.revenue === 0 && <p className="mt-3 text-[12px] text-faint">No orders yet. Sales will chart here as soon as customers check out.</p>}
        </AdminCard>

        <AdminCard title="Top products" description="By revenue, all time.">
          {stats.topProducts.length === 0 ? (
            <p className="py-6 text-[13px] text-muted">No sales yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {stats.topProducts.map((p, i) => (
                <li key={p.slug} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="font-display w-6 text-[22px] leading-none text-accent">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{p.name}</span>
                    <span className="text-[11.5px] text-muted">{p.qty} sold</span>
                  </span>
                  <span className="text-[13px] tabular-nums">{money(p.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <AdminCard title="Recent orders">
          {stats.recentOrders.length === 0 ? (
            <p className="py-6 text-[13px] text-muted">No orders yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {stats.recentOrders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium tracking-wide">{o.id}</p>
                    <p className="text-[11.5px] text-muted">
                      {o.name} · {formatDate(o.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] tabular-nums">{money(o.total)}</span>
                    <StatusPill status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Low stock" description="Pieces with 5 or fewer left.">
          {stats.lowStock.length === 0 ? (
            <p className="py-6 text-[13px] text-muted">Stock levels look healthy.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {stats.lowStock.map((p) => (
                <li key={p.slug} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 truncate text-[13px] font-medium">{p.name}</span>
                  <span className={cx('shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums', p.stock === 0 ? 'bg-[#f5e3df] text-[#9a3a2b]' : 'bg-accent-soft text-accent')}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  )
}

/* ------------------------------ categories ------------------------------ */

function CategoriesTab() {
  const { refresh } = useStore()
  const [items, setItems] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Category | 'new' | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await api<{ categories: Category[] }>('/api/admin/categories')
      setItems(res.categories)
    } catch (err) {
      window.alert(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(c: Category) {
    if (!window.confirm(`Delete “${c.name}”? Products in it will stay, but the filter link will disappear.`)) return
    try {
      await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' })
      await load()
      await refresh()
    } catch (err) {
      window.alert(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] leading-none">Categories & collections</h1>
          <p className="mt-1.5 text-[13px] text-muted">“Categories” are the main product types (Sarees, Lehengas). “Collections” are edits like Silk, Festive Wear and Wedding.</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add category
        </Button>
      </div>

      <AdminCard>
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {items.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                <span className="image-frame block h-14 w-20 shrink-0 overflow-hidden rounded-[8px]">{c.image ? <img src={c.image} alt="" className="size-full object-cover" /> : <ProductPlaceholder name={c.name} color="#b9975b" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-[22px] leading-none">{c.name}</span>
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] uppercase tracking-[0.1em] text-muted">{c.kind}</span>
                  </span>
                  <span className="mt-1 block truncate text-[12px] text-muted">
                    /{c.slug} · sort {c.sort} · {c.description}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <a href={`/collections/${c.slug}`} target="_blank" rel="noreferrer" className="px-2 text-[12.5px] underline underline-offset-4">
                    View page
                  </a>
                  <Button variant="secondary" size="sm" onClick={() => setEditing(c)}>
                    <Pencil /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void remove(c)} aria-label={`Delete ${c.name}`}>
                    <Trash2 />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      {editing && (
        <CategoryForm
          category={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await load()
            await refresh()
          }}
        />
      )}
    </div>
  )
}

function CategoryForm({ category, onClose, onSaved }: { category: Category | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    kind: category?.kind ?? 'collection',
    sort: String(category?.sort ?? 10),
    image: category?.image ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = { ...form, sort: Number(form.sort || 0) }
      if (category) await api(`/api/admin/categories/${category.id}`, { method: 'PUT', json: payload })
      else await api('/api/admin/categories', { method: 'POST', json: payload })
      await onSaved()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={category ? 'Edit category' : 'Add category'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={busy}>
            Save
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="grid gap-4 p-6 sm:grid-cols-2">
        <Field label="Name">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: category ? form.slug : e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') })} className={adminInput} />
        </Field>
        <Field label="Slug">
          <input required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className={adminInput} />
        </Field>
        <Field label="Type">
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Category['kind'] })} className={adminInput}>
            <option value="category">Category (Sarees, Lehengas)</option>
            <option value="collection">Collection (Silk, Festive, Wedding)</option>
          </select>
        </Field>
        <Field label="Sort order" hint="Lower numbers appear first.">
          <input type="number" value={form.sort} onChange={(e) => setForm({ ...form, sort: e.target.value })} className={adminInput} />
        </Field>
        <Field label="Description (shown on the collection page)" className="sm:col-span-2">
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={adminTextarea} />
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">Cover image</p>
          <div className="flex items-start gap-4">
            <div className="image-frame aspect-[3/4] w-24 shrink-0 overflow-hidden rounded-[9px]">{form.image ? <img src={form.image} alt="" className="size-full object-cover" /> : <ProductPlaceholder name={form.name || 'Category'} color="#b9975b" />}</div>
            <div className="flex flex-col gap-2">
              <ImageUploadButton max={1} label={form.image ? 'Replace image' : 'Upload image'} onUploaded={(urls) => urls[0] && setForm({ ...form, image: urls[0] })} />
              {form.image && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, image: '' })} className="self-start">
                  <Trash2 /> Remove
                </Button>
              )}
            </div>
          </div>
        </div>
        {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20] sm:col-span-2">{error}</p>}
      </form>
    </Modal>
  )
}

/* ------------------------------ orders ------------------------------ */

function OrdersTab() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | OrderStatus>('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    api<{ orders: Order[] }>('/api/admin/orders')
      .then((res) => setOrders(res.orders))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  async function updateStatus(order: Order, status: OrderStatus) {
    if (status === 'cancelled' && !window.confirm(`Cancel order ${order.id}? Stock will be returned to the catalogue.`)) return
    setBusyId(order.id)
    setError('')
    try {
      const res = await api<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(order.id)}`, { method: 'PUT', json: { status } })
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId('')
    }
  }

  const visible = orders.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    return `${o.id} ${o.name} ${o.email} ${o.phone}`.toLowerCase().includes(q)
  })

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] leading-none">Orders</h1>
        <p className="mt-1.5 text-[13px] text-muted">View orders, update fulfilment status and track payments. Status changes are reflected on the customer’s Track Order page.</p>
      </div>

      {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{error}</p>}

      <AdminCard>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <select value={filter} onChange={(e) => setFilter(e.target.value as 'all' | OrderStatus)} className={cx(adminInput, 'w-auto')} aria-label="Filter by status">
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by order ID, name, email or phone" className={cx(adminInput, 'max-w-xs')} aria-label="Search orders" />
          <span className="ml-auto text-[12.5px] text-muted">{visible.length} orders</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : visible.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-muted">No orders to show yet.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {visible.map((o) => (
              <article key={o.id} className="rounded-control border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium tracking-wide">{o.id}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {formatDateTime(o.createdAt)} · {o.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay'} · payment{' '}
                      <span className="capitalize">{o.paymentStatus}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={o.status} />
                    <select
                      value={o.status}
                      disabled={busyId === o.id}
                      onChange={(e) => void updateStatus(o, e.target.value as OrderStatus)}
                      className={cx(adminInput, 'h-9 w-auto')}
                      aria-label={`Update status for ${o.id}`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s[0].toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
                  <ul className="flex flex-col gap-2.5">
                    {o.items.map((it, i) => (
                      <li key={`${it.slug}-${i}`} className="flex items-center gap-3">
                        <span className="image-frame block size-11 shrink-0 overflow-hidden rounded-[7px]">{it.image ? <img src={it.image} alt="" className="size-full object-cover" /> : <ProductPlaceholder name={it.name} />}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium">{it.name}</span>
                          <span className="block text-[11.5px] text-muted">
                            {[it.color, it.size].filter(Boolean).join(' · ')} · Qty {it.qty} · {money(it.price)}
                          </span>
                        </span>
                        <span className="text-[12.5px] tabular-nums">{money(it.price * it.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="rounded-control bg-surface-2/50 p-3.5 text-[12px] leading-relaxed">
                    <p className="font-medium text-fg">{o.name}</p>
                    <p className="text-muted">{o.email}</p>
                    <p className="text-muted">{o.phone}</p>
                    <p className="mt-2 text-muted">
                      {o.address.line1}
                      {o.address.line2 ? `, ${o.address.line2}` : ''}, {o.address.city}, {o.address.state} — {o.address.pincode}
                    </p>
                  </div>
                </div>

                <dl className="mt-3 flex flex-wrap items-center justify-end gap-x-5 gap-y-1 border-t border-line pt-3 text-[12.5px]">
                  <span className="text-muted">
                    Subtotal <span className="ml-1 text-fg tabular-nums">{money(o.subtotal)}</span>
                  </span>
                  {o.discount > 0 && (
                    <span className="text-accent">
                      Discount {o.couponCode ? `(${o.couponCode})` : ''} <span className="ml-1 tabular-nums">−{money(o.discount)}</span>
                    </span>
                  )}
                  <span className="text-muted">
                    Shipping <span className="ml-1 text-fg tabular-nums">{o.shipping === 0 ? 'Free' : money(o.shipping)}</span>
                  </span>
                  <span className="text-[14px] font-medium">
                    Total <span className="ml-1 tabular-nums">{money(o.total)}</span>
                  </span>
                </dl>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  )
}

/* ------------------------------ customers ------------------------------ */

function CustomersTab() {
  const [rows, setRows] = useState<{ email: string; name: string; phone: string; orders: number; spent: number; lastOrderAt: number; signedUp: boolean }[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api<{ customers: typeof rows }>('/api/admin/customers')
      .then((res) => setRows(res.customers))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] leading-none">Customers</h1>
        <p className="mt-1.5 text-[13px] text-muted">Everyone who has ordered or created an account, with lifetime value.</p>
      </div>
      {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{error}</p>}
      <AdminCard>
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-muted">No customers yet. They will appear here after the first order or sign-in.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
                  <th className="py-2.5 pr-4 font-medium">Customer</th>
                  <th className="py-2.5 pr-4 font-medium">Phone</th>
                  <th className="py-2.5 pr-4 font-medium">Orders</th>
                  <th className="py-2.5 pr-4 font-medium">Total spent</th>
                  <th className="py-2.5 pr-4 font-medium">Last order</th>
                  <th className="py-2.5 font-medium">Account</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.email} className="border-b border-line last:border-0">
                    <td className="py-3 pr-4">
                      <span className="block font-medium">{c.name || '—'}</span>
                      <span className="block text-[11.5px] text-muted">{c.email}</span>
                    </td>
                    <td className="py-3 pr-4 text-muted">{c.phone || '—'}</td>
                    <td className="py-3 pr-4 tabular-nums">{c.orders}</td>
                    <td className="py-3 pr-4 tabular-nums">{money(c.spent)}</td>
                    <td className="py-3 pr-4 text-muted">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                    <td className="py-3">{c.signedUp ? <span className="rounded-full bg-[#dfeee2] px-2.5 py-0.5 text-[11px] font-medium text-[#2f6a41]">Signed up</span> : <span className="text-faint">Guest</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  )
}

/* ------------------------------ coupons ------------------------------ */

function CouponsTab() {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await api<{ coupons: Coupon[] }>('/api/admin/coupons')
      setCoupons(res.coupons)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(c: Coupon) {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return
    try {
      await api(`/api/admin/coupons/${encodeURIComponent(c.code)}`, { method: 'DELETE' })
      await load()
    } catch (err) {
      window.alert(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] leading-none">Coupons & offers</h1>
          <p className="mt-1.5 text-[13px] text-muted">Percentage or flat discounts. Customers apply them in the bag and at checkout; the server validates every code.</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add coupon
        </Button>
      </div>
      {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{error}</p>}
      <AdminCard>
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : coupons.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-muted">No coupons yet. Add one to run your first offer.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
                  <th className="py-2.5 pr-4 font-medium">Code</th>
                  <th className="py-2.5 pr-4 font-medium">Discount</th>
                  <th className="py-2.5 pr-4 font-medium">Min order</th>
                  <th className="py-2.5 pr-4 font-medium">Used</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => {
                  const expired = Boolean(c.expiresAt && c.expiresAt < Date.now())
                  return (
                    <tr key={c.code} className="border-b border-line last:border-0">
                      <td className="py-3 pr-4">
                        <span className="block font-medium tracking-wide">{c.code}</span>
                        <span className="block max-w-[260px] truncate text-[11.5px] text-muted">{c.description}</span>
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{c.type === 'percent' ? `${c.value}% off` : `${money(c.value)} off`}</td>
                      <td className="py-3 pr-4 tabular-nums">{c.minSubtotal ? money(c.minSubtotal) : '—'}</td>
                      <td className="py-3 pr-4 tabular-nums">{c.used ?? 0}</td>
                      <td className="py-3 pr-4">
                        {expired ? (
                          <span className="rounded-full bg-[#f5e3df] px-2.5 py-0.5 text-[11px] font-medium text-[#9a3a2b]">Expired</span>
                        ) : c.active ? (
                          <span className="rounded-full bg-[#dfeee2] px-2.5 py-0.5 text-[11px] font-medium text-[#2f6a41]">Active</span>
                        ) : (
                          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted">Paused</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <span className="inline-flex items-center gap-1">
                          <Button variant="secondary" size="sm" onClick={() => setEditing(c)}>
                            <Pencil /> Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => void remove(c)} aria-label={`Delete coupon ${c.code}`}>
                            <Trash2 />
                          </Button>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {editing && (
        <CouponForm
          coupon={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await load()
          }}
        />
      )}
    </div>
  )
}

function CouponForm({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({
    code: coupon?.code ?? '',
    type: coupon?.type ?? 'percent',
    value: coupon ? String(coupon.value) : '10',
    minSubtotal: coupon ? String(coupon.minSubtotal) : '2000',
    active: coupon?.active ?? true,
    expiresAt: coupon?.expiresAt ? new Date(coupon.expiresAt).toISOString().slice(0, 10) : '',
    description: coupon?.description ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload = { ...form, code: form.code.toUpperCase().trim(), value: Number(form.value), minSubtotal: Number(form.minSubtotal || 0), expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null }
      if (coupon) await api(`/api/admin/coupons/${encodeURIComponent(coupon.code)}`, { method: 'PUT', json: payload })
      else await api('/api/admin/coupons', { method: 'POST', json: payload })
      await onSaved()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={coupon ? 'Edit coupon' : 'Add coupon'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="coupon-form" loading={busy}>
            Save coupon
          </Button>
        </>
      }
    >
      <form id="coupon-form" onSubmit={submit} className="grid gap-4 p-6 sm:grid-cols-2">
        <Field label="Coupon code" hint="Letters and numbers only, e.g. WELCOME10">
          <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} className={adminInput} />
        </Field>
        <Field label="Discount type">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Coupon['type'] })} className={adminInput}>
            <option value="percent">Percentage (%)</option>
            <option value="fixed">Flat amount (₹)</option>
          </select>
        </Field>
        <Field label={form.type === 'percent' ? 'Percentage off' : 'Flat discount (₹)'}>
          <input required type="number" min={1} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className={adminInput} />
        </Field>
        <Field label="Minimum order (₹)" hint="0 means no minimum.">
          <input type="number" min={0} value={form.minSubtotal} onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })} className={adminInput} />
        </Field>
        <Field label="Expires on (optional)">
          <input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className={adminInput} />
        </Field>
        <label className="flex items-end gap-2.5 pb-2.5 text-[13px]">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="size-4 accent-[#1b1712]" />
          Active — customers can use this code
        </label>
        <Field label="Description shown in the bag" className="sm:col-span-2">
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="10% off your first order" className={adminInput} />
        </Field>
        {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20] sm:col-span-2">{error}</p>}
      </form>
    </Modal>
  )
}

/* ------------------------------ reviews ------------------------------ */

function ReviewsTab() {
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all')

  const load = useCallback(async () => {
    try {
      const res = await api<{ reviews: Review[] }>('/api/admin/reviews')
      setReviews(res.reviews)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function setStatus(r: Review, status: 'approved' | 'pending') {
    try {
      await api(`/api/admin/reviews/${r.id}`, { method: 'PUT', json: { status } })
      setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)))
    } catch (err) {
      window.alert(errorMessage(err))
    }
  }

  async function remove(r: Review) {
    if (!window.confirm('Delete this review permanently?')) return
    try {
      await api(`/api/admin/reviews/${r.id}`, { method: 'DELETE' })
      setReviews((prev) => prev.filter((x) => x.id !== r.id))
    } catch (err) {
      window.alert(errorMessage(err))
    }
  }

  const visible = reviews.filter((r) => filter === 'all' || r.status === filter)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] leading-none">Customer reviews</h1>
        <p className="mt-1.5 text-[13px] text-muted">New reviews wait as “pending” until you approve them. Approved reviews appear on the product page and count towards its rating.</p>
      </div>
      {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{error}</p>}
      <AdminCard>
        <div className="mb-4 flex flex-wrap gap-2">
          {(['all', 'pending', 'approved'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={cx('h-9 rounded-full border px-4 text-[12.5px] capitalize transition-colors', filter === f ? 'border-ink bg-ink text-ivory' : 'border-line-strong text-muted hover:border-fg hover:text-fg')}
            >
              {f} ({f === 'all' ? reviews.length : reviews.filter((r) => r.status === f).length})
            </button>
          ))}
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : visible.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-muted">No reviews in this view.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {visible.map((r) => (
              <li key={r.id} className="rounded-control border border-line p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Stars value={r.rating} />
                      <span className="text-[13px] font-medium">{r.name}</span>
                      <StatusPill status={r.status} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted">
                      On{' '}
                      <Link to={`/product/${r.productSlug}`} className="underline underline-offset-2 hover:text-fg">
                        {r.productName ?? r.productSlug}
                      </Link>{' '}
                      · {formatDate(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {r.status === 'pending' ? (
                      <Button variant="secondary" size="sm" onClick={() => void setStatus(r, 'approved')}>
                        <Check /> Approve
                      </Button>
                    ) : (
                      <Button variant="secondary" size="sm" onClick={() => void setStatus(r, 'pending')}>
                        Move to pending
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => void remove(r)} aria-label="Delete review">
                      <Trash2 />
                    </Button>
                  </div>
                </div>
                {r.title && <p className="mt-3 text-[13.5px] font-medium">{r.title}</p>}
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{r.body}</p>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  )
}
