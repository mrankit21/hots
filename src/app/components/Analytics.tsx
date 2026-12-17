import { useEffect } from 'react'
import { useLocation } from 'react-router'

import { useStore } from '../lib/store'

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: any; _fbq?: unknown }

function load(src: string) {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

/** GA4 and Meta Pixel page views. Does nothing until the IDs are set in Admin; skips admin pages. */
export function Analytics() {
  const { gaId, metaPixelId } = useStore().settings
  const { pathname } = useLocation()
  useEffect(() => {
    if (pathname.startsWith('/admin')) return
    const w = window as W
    if (gaId) {
      if (!w.gtag) {
        w.dataLayer = []
        w.gtag = function () {
          // eslint-disable-next-line prefer-rest-params
          w.dataLayer!.push(arguments)
        }
        w.gtag('js', new Date())
        w.gtag('config', gaId, { send_page_view: false })
        load(`https://www.googletagmanager.com/gtag/js?id=${gaId}`)
      }
      w.gtag('event', 'page_view', { page_path: pathname })
    }
    if (metaPixelId) {
      if (!w.fbq) {
        const fbq: any = (...a: unknown[]) => (fbq.callMethod ? fbq.callMethod(...a) : fbq.queue.push(a))
        Object.assign(fbq, { queue: [], loaded: true, version: '2.0', push: fbq })
        w.fbq = w._fbq = fbq
        fbq('init', metaPixelId)
        load('https://connect.facebook.net/en_US/fbevents.js')
      }
      w.fbq('track', 'PageView')
    }
  }, [pathname, gaId, metaPixelId])
  return null
}
