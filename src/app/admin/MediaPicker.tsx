import { ImageIcon, Trash2, Upload, Video } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'

import { isVideoSrc } from '../../shared/media'
import { Button } from '../components/ui'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { compressImage } from '../lib/image'
import { cx } from '../lib/cx'

export const MAX_VIDEO_MB = 25

/** Compress in the browser, upload, return the stored image URL. */
export async function uploadImageFile(file: File): Promise<string> {
  const data = await compressImage(file)
  const res = await api<{ url: string }>('/api/admin/images', { method: 'POST', json: { data } })
  return res.url
}

export async function uploadVideoFile(file: File): Promise<string> {
  if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new Error(`Use a video under ${MAX_VIDEO_MB} MB.`)
  const res = await fetch('/api/admin/videos', { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } })
  const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null
  if (!res.ok || !data?.url) throw new Error(data?.error ?? 'Upload failed.')
  return data.url
}

/** Upload exactly what was picked: a photo or a video. Logos keep animation, so they skip compression. */
export async function uploadAny(file: File, opts?: { rawImage?: boolean }): Promise<string> {
  if (file.type.startsWith('video/')) return uploadVideoFile(file)
  if (opts?.rawImage) {
    if (file.size > 1_400_000) throw new Error('Logo images must be smaller than 1.4 MB.')
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result))
      r.onerror = () => reject(new Error('The file could not be read.'))
      r.readAsDataURL(file)
    })
    return (await api<{ url: string }>('/api/admin/images', { method: 'POST', json: { data } })).url
  }
  return uploadImageFile(file)
}

type Kind = 'image' | 'video'

/**
 * One upload spot for ONE device. Pick Photo or Video, upload, see a preview, remove.
 * There is no link box: everything is uploaded.
 */
export function MediaSlot({
  label,
  value,
  onChange,
  allow = ['image', 'video'],
  rawImage,
  aspect = 'aspect-[4/3]',
  hint,
}: {
  label: string
  value: string
  onChange: (url: string) => void
  allow?: Kind[]
  rawImage?: boolean
  aspect?: string
  hint?: ReactNode
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current: Kind = value ? (isVideoSrc(value) ? 'video' : 'image') : allow[0]
  const [picked, setPicked] = useState<Kind | null>(null)
  const kind = picked ?? current
  const accept = kind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/avif,image/gif'

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      if (kind === 'video' && !file.type.startsWith('video/')) throw new Error('Choose an MP4 or WebM video.')
      if (kind === 'image' && file.type.startsWith('video/')) throw new Error('Choose a photo, or switch to Video above.')
      onChange(await uploadAny(file, { rawImage }))
      setPicked(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-[12px] font-medium tracking-wide text-muted">{label}</p>
      {allow.length > 1 && (
        <div role="radiogroup" aria-label={`${label} type`} className="inline-flex self-start overflow-hidden rounded-control border border-line-strong text-[12px]">
          {allow.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setPicked(k)}
              className={cx('inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors', kind === k ? 'bg-fg text-bg' : 'text-muted hover:text-fg')}
            >
              {k === 'image' ? <ImageIcon className="size-3.5" /> : <Video className="size-3.5" />}
              {k === 'image' ? 'Photo' : 'Video'}
            </button>
          ))}
        </div>
      )}
      <div className={cx('image-frame relative w-36 overflow-hidden rounded-[10px] bg-surface-2', aspect)}>
        {value ? (
          isVideoSrc(value) ? (
            <video key={value} src={value} muted loop playsInline autoPlay className="size-full object-cover" />
          ) : (
            <img src={value} alt="" className="size-full object-cover" />
          )
        ) : (
          <span className="grid size-full place-items-center px-2 text-center text-[11px] text-faint">Nothing uploaded</span>
        )}
      </div>
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={onFile} aria-label={`Upload ${kind} for ${label}`} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
          <Upload /> {value ? `Replace ${kind === 'video' ? 'video' : 'photo'}` : `Upload ${kind === 'video' ? 'video' : 'photo'}`}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>
            <Trash2 /> Remove
          </Button>
        )}
      </div>
      {error && <span className="text-[12px] text-[#a03325]">{error}</span>}
      <span className="text-[11px] text-faint">{hint ?? (kind === 'video' ? `MP4 or WebM, up to ${MAX_VIDEO_MB} MB.` : 'Photos are resized and stored securely.')}</span>
    </div>
  )
}

/** Laptop upload and Phone upload side by side. An empty phone slot shows the laptop one. */
export function MediaPair({
  title,
  laptop,
  phone,
  onChange,
  allow,
  rawImage,
  aspect,
  note,
}: {
  title?: string
  laptop: string
  phone: string
  onChange: (next: { laptop: string; phone: string }) => void
  allow?: Kind[]
  rawImage?: boolean
  aspect?: string
  note?: ReactNode
}) {
  return (
    <div>
      {title && <p className="mb-2 text-[13px] font-medium">{title}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <MediaSlot label="Laptop / desktop" value={laptop} onChange={(url) => onChange({ laptop: url, phone })} allow={allow} rawImage={rawImage} aspect={aspect} />
        <MediaSlot label="Phone" value={phone} onChange={(url) => onChange({ laptop, phone: url })} allow={allow} rawImage={rawImage} aspect={aspect ?? 'aspect-[3/4]'} hint="Optional. If left empty, phones show the laptop upload." />
      </div>
      {note && <p className="mt-2 max-w-md text-[11.5px] leading-relaxed text-faint">{note}</p>}
    </div>
  )
}
