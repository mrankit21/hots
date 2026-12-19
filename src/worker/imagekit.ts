// Uploads to ImageKit when IMAGEKIT_PRIVATE_KEY is set. The returned https URL is saved like any other image link.
export async function uploadToImageKit(privateKey: string, bytes: Uint8Array, mime: string, folder: 'images' | 'videos'): Promise<{ url: string } | { error: string }> {
  const ext = mime.split('/')[1] ?? 'bin'
  const form = new FormData()
  form.set('file', new Blob([bytes as BlobPart], { type: mime }), `${crypto.randomUUID()}.${ext}`)
  form.set('fileName', `${crypto.randomUUID()}.${ext}`)
  form.set('folder', `/hots/${folder}`)
  form.set('useUniqueFileName', 'true')
  let res: Response
  try {
    res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', headers: { Authorization: `Basic ${btoa(`${privateKey}:`)}` }, body: form })
  } catch {
    return { error: 'Could not reach ImageKit. Try again.' }
  }
  const data = (await res.json().catch(() => null)) as { url?: string; message?: string } | null
  if (!res.ok || !data?.url?.startsWith('https://')) return { error: `ImageKit upload failed${data?.message ? `: ${data.message}` : '.'}` }
  return { url: data.url }
}
