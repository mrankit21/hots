import { useState, type ChangeEvent } from 'react'

import type { Settings } from '../../shared/types'
import { errorMessage } from '../lib/format'
import { LogoUploader } from './LogoUploader'
import { adminInput } from './parts'

const PLACES = [
  ['logoHeader', 'Header and menu'],
  ['logoFooter', 'Footer'],
  ['logoStory', 'Home page brand story'],
  ['logoAbout', 'About page'],
] as const

type Key = (typeof PLACES)[number][0] | 'closingVideo' | 'closingOpacity'

export function LogoPlaces({ draft, set }: { draft: Settings; set: (key: Key, value: string) => void }) {
  const [custom, setCustom] = useState<Record<string, boolean>>({})
  const [status, setStatus] = useState('')

  async function pickVideo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setStatus('Uploading…')
    try {
      const res = await fetch('/api/admin/videos', { method: 'POST', body: file, headers: { 'Content-Type': file.type } })
      const data = (await res.json()) as { url?: string; error?: string }
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed.')
      set('closingVideo', data.url)
      setStatus('Video uploaded. Click Save changes.')
    } catch (err) {
      setStatus(errorMessage(err))
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-5 text-[13px]">
      {PLACES.map(([key, label]) => {
        const value = draft[key]
        const mode = value === 'none' ? 'none' : value || custom[key] ? 'custom' : 'main'
        return (
          <div key={key}>
            <p className="mb-1 font-medium">{label} logo</p>
            <select
              className={adminInput}
              value={mode}
              onChange={(e) => {
                setCustom((c) => ({ ...c, [key]: e.target.value === 'custom' }))
                set(key, e.target.value === 'none' ? 'none' : '')
              }}
            >
              <option value="main">Main logo</option>
              <option value="custom">Upload a different logo</option>
              <option value="none">No logo</option>
            </select>
            {mode === 'custom' && <LogoUploader value={value} onChange={(url) => set(key, url)} />}
          </div>
        )
      })}

      <div className="flex flex-col gap-2">
        <p className="font-medium">Background video for the closing HOTS section (MP4/WebM, max 25 MB)</p>
        <input type="file" accept="video/mp4,video/webm" onChange={(e) => void pickVideo(e)} />
        <input className={adminInput} value={draft.closingVideo} onChange={(e) => set('closingVideo', e.target.value)} placeholder="Or a video link: /videos/my-video.mp4" />
        {draft.closingVideo && (
          <button type="button" className="self-start underline underline-offset-4" onClick={() => { set('closingVideo', ''); setStatus('Video deleted. Click Save changes.') }}>
            Delete video
          </button>
        )}
        {status && <p className="text-muted">{status}</p>}
        <label className="flex flex-col gap-1">
          Video visibility: {draft.closingOpacity}%
          <input type="range" min={5} max={100} step={5} value={draft.closingOpacity} onChange={(e) => set('closingOpacity', e.target.value)} />
        </label>
      </div>
    </div>
  )
}
