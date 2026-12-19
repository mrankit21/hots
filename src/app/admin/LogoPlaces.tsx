import { useState } from 'react'

import type { Settings } from '../../shared/types'
import { MediaPair } from './MediaPicker'
import { adminInput } from './parts'

const PLACES = [
  ['logoHeader', 'Header and menu'],
  ['logoFooter', 'Footer'],
  ['logoStory', 'Home page brand story'],
  ['logoAbout', 'About page'],
] as const

type Key = (typeof PLACES)[number][0] | 'logoImage' | 'closingVideo' | 'closingOpacity' | `${(typeof PLACES)[number][0]}Mobile` | 'logoImageMobile' | 'closingVideoMobile'

export function LogoPlaces({ draft, set }: { draft: Settings; set: (key: Key, value: string) => void }) {
  const [custom, setCustom] = useState<Record<string, boolean>>({})

  return (
    <div className="mt-2 flex flex-col gap-6 text-[13px]">
      <MediaPair
        title="Main website logo"
        rawImage
        aspect="aspect-[3/2]"
        laptop={draft.logoImage}
        phone={draft.logoImageMobile ?? ''}
        onChange={(m) => {
          set('logoImage', m.laptop)
          set('logoImageMobile', m.phone)
        }}
        note="PNG, WebP, GIF or JPG up to 1.4 MB, or a short MP4/WebM video."
      />

      {PLACES.map(([key, label]) => {
        const value = draft[key]
        const mode = value === 'none' ? 'none' : value || draft[`${key}Mobile`] || custom[key] ? 'custom' : 'main'
        return (
          <div key={key}>
            <p className="mb-1 font-medium">{label} logo</p>
            <select
              className={adminInput}
              value={mode}
              onChange={(e) => {
                setCustom((c) => ({ ...c, [key]: e.target.value === 'custom' }))
                set(key, e.target.value === 'none' ? 'none' : '')
                set(`${key}Mobile`, '')
              }}
            >
              <option value="main">Main logo</option>
              <option value="custom">Upload a different logo</option>
              <option value="none">No logo</option>
            </select>
            {mode === 'custom' && (
              <div className="mt-3">
                <MediaPair rawImage aspect="aspect-[3/2]" laptop={value === 'none' ? '' : value} phone={draft[`${key}Mobile`] ?? ''} onChange={(m) => { set(key, m.laptop); set(`${key}Mobile`, m.phone) }} />
              </div>
            )}
          </div>
        )
      })}

      <div className="flex flex-col gap-3">
        <MediaPair
          title="Closing section background (photo or video)"
          laptop={draft.closingVideo}
          phone={draft.closingVideoMobile ?? ''}
          onChange={(m) => {
            set('closingVideo', m.laptop)
            set('closingVideoMobile', m.phone)
          }}
        />
        <label className="flex flex-col gap-1">
          Background visibility: {draft.closingOpacity}%
          <input type="range" min={5} max={100} step={5} value={draft.closingOpacity} onChange={(e) => set('closingOpacity', e.target.value)} />
        </label>
      </div>
    </div>
  )
}
