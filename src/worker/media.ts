// Uploaded photos and videos go to ImageKit. Without an ImageKit key, photos are kept in
// MongoDB (fine for local development) and video upload is off.
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024

export function videoType(bytes: Uint8Array): 'video/mp4' | 'video/webm' | null {
  if (bytes.length > 12 && String.fromCharCode(...bytes.subarray(4, 8)) === 'ftyp') return 'video/mp4'
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'video/webm'
  return null
}
