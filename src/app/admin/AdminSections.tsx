import { useEffect, useState } from 'react'

import { HOME_SECTIONS, type HomeSectionId, type Settings } from '../../shared/types'
import { Spinner } from '../components/ui'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/format'
import { useStore } from '../lib/store'
import { AdminCard, JumpMenu } from './parts'

/** Admin → Homepage sections: switch each homepage section on or off. Changes go live straight away. */
export function AdminSections() {
  const { refresh } = useStore()
  const [hidden, setHidden] = useState<HomeSectionId[] | null>(null)
  const [busy, setBusy] = useState<HomeSectionId | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<{ settings: Settings }>('/api/admin/settings')
      .then((res) => setHidden(res.settings.hiddenSections ?? []))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  async function toggle(id: HomeSectionId) {
    if (!hidden || busy) return
    const before = hidden
    const next = hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id]
    setHidden(next)
    setBusy(id)
    setError('')
    try {
      const res = await api<{ settings: Settings }>('/api/admin/settings', { method: 'PUT', json: { hiddenSections: next } })
      setHidden(res.settings.hiddenSections ?? [])
      await refresh()
    } catch (err) {
      setHidden(before)
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  if (!hidden) {
    return error ? <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">{error}</p> : <div className="flex justify-center py-16"><Spinner /></div>
  }

  const shown = HOME_SECTIONS.length - hidden.length

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[34px] leading-none">Homepage sections</h1>
        <p className="mt-2 text-[13px] text-muted">
          Switch a section off and it disappears from the website. Switch it on again whenever you have products for it. {shown} of {HOME_SECTIONS.length} showing.
        </p>
      </div>

      <div className="sticky top-16 z-20 rounded-card border border-line bg-bg/95 p-2 backdrop-blur"><JumpMenu items={HOME_SECTIONS.map((x, n) => ({ id: `sec-${x.id}`, label: `${n + 1}. ${x.label}` }))} /></div>

      {error && <p role="alert" className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">{error}</p>}

      <AdminCard>
        <ul className="divide-y divide-line">
          {HOME_SECTIONS.map((s, i) => {
            const on = !hidden.includes(s.id)
            return (
              <li key={s.id} id={`sec-${s.id}`} data-jump data-label={`${i + 1}. ${s.label}`} className="flex scroll-mt-44 items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium">
                    <span className="mr-2 tabular-nums text-faint">{i + 1}.</span>
                    {s.label}
                  </p>
                  <p className={cx('mt-0.5 text-[12px]', on ? 'text-[#2f6b45]' : 'text-muted')}>{on ? 'Showing on website' : 'Hidden from website'}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${on ? 'Hide' : 'Show'} ${s.label}`}
                  disabled={busy !== null}
                  onClick={() => void toggle(s.id)}
                  className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60', on ? 'bg-[#2f6b45]' : 'bg-line-strong')}
                >
                  <span className={cx('absolute top-0.5 size-6 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
                </button>
              </li>
            )
          })}
        </ul>
      </AdminCard>
    </div>
  )
}
