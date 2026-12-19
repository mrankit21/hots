import { heroSlides as defaults } from '../../config/heroSlides'
import type { HeroSlideContent } from '../../shared/types'
import { Button, Field } from '../components/ui'
import { MediaSlot } from './MediaPicker'
import { AdminCard, adminInput } from './parts'

const textFields = [
  ['label', 'Small label'],
  ['title', 'Title'],
  ['tagline', 'Tagline'],
  ['ctaText', 'Button text'],
  ['ctaLink', 'Button page (e.g. /shop)'],
] as const

/** One device: a slide shows either a photo or a video. Choosing one clears the other. */
function deviceValue(photo: string | undefined, video: string | undefined) {
  return video || photo || ''
}

export function HeroSlidesEditor({ slides, onChange }: { slides: HeroSlideContent[]; onChange: (slides: HeroSlideContent[]) => void }) {
  // Until the owner saves their own, show the built-in slides as the starting point.
  const list: HeroSlideContent[] = slides.length ? slides : defaults.map(({ id: _id, ...slide }) => slide)
  const patch = (i: number, change: Partial<HeroSlideContent>) => onChange(list.map((s, n) => (n === i ? { ...s, ...change } : s)))
  const isVideo = (u: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)

  return (
    <AdminCard title="Homepage hero slides" description="Each slide can use a photo or a video. Laptop and phone are uploaded separately; if phone is empty, phones show the laptop one.">
      <div className="flex flex-col gap-6">
        {list.map((slide, i) => (
          <div key={i} className="grid gap-4 border-b border-line pb-6 sm:grid-cols-2">
            <div className="grid gap-5 sm:col-span-2 sm:grid-cols-2">
              <MediaSlot
                label="Laptop / desktop"
                aspect="aspect-[16/9]"
                value={deviceValue(slide.poster, slide.videoSrc)}
                onChange={(url) => patch(i, isVideo(url) ? { videoSrc: url } : { poster: url, videoSrc: '' })}
              />
              <MediaSlot
                label="Phone"
                aspect="aspect-[9/16]"
                value={deviceValue(slide.mobilePoster, slide.mobileVideoSrc)}
                hint="Optional. If left empty, phones show the laptop upload."
                onChange={(url) => patch(i, isVideo(url) ? { mobileVideoSrc: url } : { mobilePoster: url, mobileVideoSrc: '' })}
              />
            </div>
            {list.length > 1 && (
              <div className="sm:col-span-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => onChange(list.filter((_, n) => n !== i))}>
                  Remove slide
                </Button>
              </div>
            )}
            {textFields.map(([key, label]) => (
              <Field key={key} label={label}>
                <input className={adminInput} value={slide[key] ?? ''} onChange={(e) => patch(i, { [key]: e.target.value })} />
              </Field>
            ))}
          </div>
        ))}
        {list.length < 8 && (
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...list, { ...list[list.length - 1] }])}>
            Add slide (copies the last one)
          </Button>
        )}
      </div>
    </AdminCard>
  )
}
