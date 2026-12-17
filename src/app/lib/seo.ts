import { useEffect } from 'react'

export function useSeo(title: string, description?: string) {
  useEffect(() => {
    document.title = title.includes('HOTS') ? title : `${title} | HOTS — House of the Sarees`
    if (description) {
      const meta = document.querySelector('meta[name="description"]')
      if (meta) meta.setAttribute('content', description)
    }
  }, [title, description])
}
