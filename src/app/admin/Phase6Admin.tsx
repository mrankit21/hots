import { useEffect, useState } from 'react'

import type { Appointment, ReturnRequest, Settings } from '../../shared/types'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { Button } from '../components/ui'
import { MediaPair } from './MediaPicker'
import { AdminCard, adminInput } from './parts'

export function AdminCalls() {
  const [list, setList] = useState<Appointment[]>([])
  const [error, setError] = useState('')
  const load = () => api<{ appointments: Appointment[] }>('/api/admin/appointments').then((r) => setList(r.appointments)).catch((e) => setError(errorMessage(e)))
  useEffect(() => {
    void load()
    const timer = setInterval(load, 60_000)
    return () => clearInterval(timer)
  }, [])
  const mark = (id: string, status: string) => api(`/api/admin/appointments/${id}`, { method: 'POST', json: { status } }).then(load).catch((e) => setError(errorMessage(e)))

  return (
    <AdminCard title={`Video calls (${list.filter((a) => a.status === 'new').length} new)`}>
      {error && <p className="text-[#a03325]">{error}</p>}
      {!list.length && <p className="text-muted">No bookings yet.</p>}
      {list.map((a) => {
        const phone = a.phone.length === 10 ? `91${a.phone}` : a.phone
        const text = encodeURIComponent(`Hi ${a.name}, your HOTS video call on ${a.date} at ${a.time} IST is ${a.status === 'cancelled' ? 'cancelled' : 'confirmed'}.`)
        return (
          <div key={a.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 text-[13.5px]">
            <p className="min-w-52 flex-1">{a.date} {a.time}, {a.name}, {a.phone} ({a.status}){a.note && <span className="block text-muted">{a.note}</span>}</p>
            {a.status === 'new' && <Button size="sm" onClick={() => mark(a.id, 'confirmed')}>Confirm</Button>}
            {a.status !== 'cancelled' && <Button size="sm" variant="ghost" onClick={() => mark(a.id, 'cancelled')}>Cancel</Button>}
            <a className="underline" target="_blank" rel="noreferrer" href={`https://wa.me/${phone}?text=${text}`}>WhatsApp</a>
          </div>
        )
      })}
    </AdminCard>
  )
}

type Row = Record<string, string | boolean>

/** Which text boxes a list row has, and which keys hold its laptop and phone upload. */
function ListEditor({
  title,
  rows,
  blank,
  media,
  mediaTitle,
  allow,
  onChange,
}: {
  title: string
  rows: Row[]
  blank: Row
  media: { laptop: string; phone: string }
  mediaTitle: string
  allow?: ('image' | 'video')[]
  onChange: (rows: Row[]) => void
}) {
  const patch = (i: number, p: Row) => onChange(rows.map((r, n) => (n === i ? { ...r, ...p } : r)))
  const textKeys = Object.keys(blank).filter((k) => k !== media.laptop && k !== media.phone && k !== 'poster')
  return (
    <AdminCard title={title}>
      {rows.map((row, i) => (
        <div key={i} className="mb-4 grid gap-3 border-b border-line pb-4">
          {textKeys.map((k) =>
            k === 'consent' ? (
              <label key={k} className="flex gap-2 text-[13px]"><input type="checkbox" checked={row[k] === true} onChange={(e) => patch(i, { [k]: e.target.checked })} /> Customer has given permission to publish</label>
            ) : (
              <input key={k} className={adminInput} placeholder={k === 'link' ? 'link (page on your site, e.g. /shop)' : k} aria-label={k} value={String(row[k] ?? '')} onChange={(e) => patch(i, { [k]: e.target.value })} />
            ),
          )}
          <MediaPair
            title={mediaTitle}
            allow={allow}
            aspect="aspect-[3/4]"
            laptop={String(row[media.laptop] ?? '')}
            phone={String(row[media.phone] ?? '')}
            onChange={(m) => patch(i, { [media.laptop]: m.laptop, [media.phone]: m.phone })}
          />
          <div>
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange(rows.filter((_, n) => n !== i))}>Remove</Button>
          </div>
        </div>
      ))}
      <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...rows, { ...blank }])}>Add</Button>
    </AdminCard>
  )
}

export function StoryEditors({ draft, set }: { draft: Settings; set: <K extends keyof Settings>(key: K, value: Settings[K]) => void }) {
  return (
    <>
      <AdminCard title="Analytics">
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={adminInput} placeholder="GA4 ID (G-XXXXXXX)" aria-label="GA4 ID" value={draft.gaId ?? ''} onChange={(e) => set('gaId', e.target.value.trim())} />
          <input className={adminInput} placeholder="Meta Pixel ID" aria-label="Meta Pixel ID" value={draft.metaPixelId ?? ''} onChange={(e) => set('metaPixelId', e.target.value.trim())} />
        </div>
      </AdminCard>
      <ListEditor title="Lookbook chapters" mediaTitle="Chapter photo or video" media={{ laptop: 'image', phone: 'imageMobile' }} rows={(draft.lookbook ?? []) as unknown as Row[]} blank={{ title: '', text: '', image: '', imageMobile: '', link: '' }} onChange={(r) => set('lookbook', r as unknown as Settings['lookbook'])} />
      <ListEditor title="Client stories" mediaTitle="Story video or photo" media={{ laptop: 'videoSrc', phone: 'mobileVideoSrc' }} rows={(draft.stories ?? []) as unknown as Row[]} blank={{ name: '', quote: '', videoSrc: '', mobileVideoSrc: '', poster: '', consent: false }} onChange={(r) => set('stories', r as unknown as Settings['stories'])} />
      <AdminCard title="Cream feature section" description="The cream band on the homepage: Photos from “Store photos” (below) are on the left and swipe; this text stays fixed on the right. Leave a field empty to hide that line.">
        <div className="grid gap-3">
          <input className={adminInput} placeholder="Small line (e.g. A Modern Take on Timeless Sarees)" aria-label="Small line" value={draft.featureEyebrow ?? 'A Modern Take on Timeless Sarees'} onChange={(e) => set('featureEyebrow', e.target.value)} />
          <input className={adminInput} placeholder="Script word (e.g. hots)" aria-label="Script word" value={draft.featureScript ?? 'hots'} onChange={(e) => set('featureScript', e.target.value)} />
          <input className={adminInput} placeholder="Title (e.g. House of the Sarees)" aria-label="Title" value={draft.featureTitle ?? 'House of the Sarees'} onChange={(e) => set('featureTitle', e.target.value)} />
          <input className={adminInput} placeholder="Tagline (italic line)" aria-label="Tagline" value={draft.featureText ?? 'Timeless drapes, modern muse — a celebration of you in every saree.'} onChange={(e) => set('featureText', e.target.value)} />
        </div>
      </AdminCard>
      <AdminCard title="Store photos (up to 4)" description="These photos fill the left side of the cream feature section. Add one and it shows alone; add more and they become a left-right swipe, while the text on the right stays fixed. Each can be a photo or a video, with separate laptop and phone uploads.">
        <div className="grid gap-6 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-[10px] border border-line p-4">
              <MediaPair
                title={`Store photo ${i + 1}`}
                aspect="aspect-square"
                laptop={draft.storyPhotos?.[i] ?? ''}
                phone={draft.storyPhotosMobile?.[i] ?? ''}
                onChange={(m) => {
                  const laptop = Array.from({ length: 4 }, (_, n) => draft.storyPhotos?.[n] ?? '')
                  const phone = Array.from({ length: 4 }, (_, n) => draft.storyPhotosMobile?.[n] ?? '')
                  laptop[i] = m.laptop
                  phone[i] = m.phone
                  set('storyPhotos', laptop)
                  set('storyPhotosMobile', phone)
                }}
              />
            </div>
          ))}
        </div>
      </AdminCard>
    </>
  )
}

export function AdminReturns() {
  const [list, setList] = useState<ReturnRequest[]>([])
  const [error, setError] = useState('')
  const load = () => api<{ returns: ReturnRequest[] }>('/api/admin/returns').then((r) => setList(r.returns)).catch((e) => setError(errorMessage(e)))
  useEffect(() => void load(), [])
  const mark = (id: string, status: string) => api(`/api/admin/returns/${id}`, { method: 'POST', json: { status } }).then(load).catch((e) => setError(errorMessage(e)))
  return (
    <AdminCard title="Returns and exchanges">
      {error && <p className="text-[#a03325]">{error}</p>}
      {list.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 text-[13.5px]">
          <p className="min-w-52 flex-1">{r.orderId}, {r.type} ({r.status})<span className="block text-muted">{r.reason}</span></p>
          {['approved', 'rejected', 'completed'].map((s) => <Button key={s} size="sm" variant="ghost" onClick={() => mark(r.id, s)}>{s}</Button>)}
        </div>
      ))}
      <a href="/api/admin/newsletter" className="mt-4 inline-block underline">Download newsletter emails (CSV)</a>
    </AdminCard>
  )
}
