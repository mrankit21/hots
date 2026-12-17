import { toOrder, type Env } from './db'

export async function sendEmail(env: Env, to: string | undefined, subject: string, text: string): Promise<void> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !to) return
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
    })
    if (!res.ok) console.error('Email failed', res.status)
  } catch {
    console.error('Email failed')
  }
}

/** Sends the order emails once, however many times verify and webhook call it. */
export async function notifyOrder(env: Env, id: string): Promise<void> {
  const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>()
  if (!row) return
  const o = toOrder(row as Parameters<typeof toOrder>[0])
  if (o.status === 'cancelled') return
  const claim = await env.DB.prepare('INSERT OR IGNORE INTO notified (order_id) VALUES (?)').bind(id).run()
  if (!claim.meta?.changes) return
  const lines = o.items.map((i) => `${i.qty} x ${i.name}`).join('\n')
  await sendEmail(env, o.email, `Your HOTS order ${o.id}`, `Thank you for your order ${o.id}.\n\n${lines}\n\nTotal: Rs ${o.total}`)
  await sendEmail(env, env.OWNER_EMAIL, `New order ${o.id}`, `${lines}\n\nTotal: Rs ${o.total}`)
}

let token = { value: '', until: 0 }

/** Courier delivery date from Shiprocket, or null when not set up or unavailable. */
export async function deliveryDate(env: Env, pincode: string): Promise<string | null> {
  if (!env.SHIPROCKET_EMAIL || !env.SHIPROCKET_PASSWORD || !env.PICKUP_PINCODE) return null
  try {
    const base = 'https://apiv2.shiprocket.in/v1/external'
    if (Date.now() > token.until) {
      const res = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: env.SHIPROCKET_EMAIL, password: env.SHIPROCKET_PASSWORD }) })
      const data = (await res.json()) as { token?: string }
      if (!data.token) return null
      token = { value: data.token, until: Date.now() + 8 * 86_400_000 }
    }
    const res = await fetch(`${base}/courier/serviceability/?pickup_postcode=${env.PICKUP_PINCODE}&delivery_postcode=${pincode}&weight=1&cod=0`, { headers: { authorization: `Bearer ${token.value}` } })
    const data = (await res.json()) as { data?: { available_courier_companies?: { etd?: string }[] } }
    return data.data?.available_courier_companies?.[0]?.etd ?? null
  } catch {
    return null
  }
}
