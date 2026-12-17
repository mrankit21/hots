import { useState, type ChangeEvent } from 'react'

import { api } from '../lib/api'
import { errorMessage } from '../lib/format'

/** Sends the file as it is (no canvas compression), so GIF/WebP animation survives. */
export function LogoUploader({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [status, setStatus] = useState('')

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 1_400_000) return setStatus('Logo 1.4 MB se chhota hona chahiye.')
    setStatus('Uploading…')
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const res = await api<{ url: string }>('/api/admin/images', { method: 'POST', json: { data: reader.result } })
        onChange(res.url)
        setStatus('Upload ho gaya. Ab Save dabao.')
      } catch (err) {
        setStatus(errorMessage(err))
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="mt-4 flex flex-col items-start gap-3 text-[13px]">
      <p className="font-medium">Website logo (PNG, WebP, GIF, JPG · max 1.4 MB)</p>
      <img src={value || '/images/hots-logo-still.webp'} alt="Current logo" className="max-h-32 w-auto rounded-control border border-current/15" />
      <input type="file" accept="image/png,image/webp,image/gif,image/jpeg" onChange={pick} />
      {value && (
        <button type="button" onClick={() => { onChange(''); setStatus('Default logo chuna. Ab Save dabao.') }} className="underline underline-offset-4">
          Default logo wapas lagao
        </button>
      )}
      {status && <p className="text-muted">{status}</p>}
    </div>
  )
}
