/** A media link is a video when it ends in a video extension. Everything else is a photo. */
export function isVideoSrc(src: string | undefined | null): boolean {
  return Boolean(src) && /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(src as string)
}

/** First photo (not video) in a list, for places that can only show a still, like order items. */
export function firstPhoto(list: string[] | undefined): string {
  return list?.find((s) => s && !isVideoSrc(s)) ?? ''
}
