import { Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'

import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { compressImage } from '../lib/image'
import { Button } from '../components/ui'

/** Compress in the browser, upload to the Worker, return the stored image URL. */
export async function uploadImageFile(file: File): Promise<string> {
  const data = await compressImage(file)
  const res = await api<{ url: string }>('/api/admin/images', { method: 'POST', json: { data } })
  return res.url
}

export function ImageUploadButton({
  onUploaded,
  multiple,
  label = 'Upload image',
  max = 8,
}: {
  onUploaded: (urls: string[]) => void
  multiple?: boolean
  label?: string
  max?: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, max)
    if (!files.length) return
    setBusy(true)
    setError('')
    try {
      const urls: string[] = []
      for (const file of files) urls.push(await uploadImageFile(file))
      onUploaded(urls)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple={multiple} className="hidden" onChange={onChange} aria-label={label} />
      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
        <Upload /> {label}
      </Button>
      {error && <span className="text-[12px] text-[#a03325]">{error}</span>}
      <span className="text-[11px] text-faint">Images are resized to 1200px and stored securely.</span>
    </span>
  )
}

export function VideoUploadButton({ onUploaded }: { onUploaded: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    setError('')
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('Use a video under 25 MB.')
      const res = await fetch('/api/admin/videos', { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } })
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null
      if (!res.ok || !data?.url) throw new Error(data?.error ?? 'Upload failed.')
      onUploaded(data.url)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <input ref={inputRef} type="file" accept="video/mp4,video/webm" className="hidden" onChange={onChange} aria-label="Upload video" />
      <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
        <Upload /> Upload video
      </Button>
      {error && <span className="text-[12px] text-[#a03325]">{error}</span>}
    </span>
  )
}

export function AdminCard({ title, action, children, description }: { title?: string; action?: ReactNode; children: ReactNode; description?: string }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-[26px] leading-none">{title}</h2>}
            {description && <p className="mt-1.5 text-[12.5px] text-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export const adminInput = 'h-10 w-full min-w-0 rounded-control border border-line-strong bg-bg px-3 text-[13.5px] text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'
export const adminTextarea = 'w-full min-w-0 rounded-control border border-line-strong bg-bg px-3 py-2.5 text-[13.5px] leading-relaxed text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'
