import { heroSlides as defaults } from '../../config/heroSlides'
import type { HeroSlideContent } from '../../shared/types'
import { Button, Field } from '../components/ui'
import { AdminCard, ImageUploadButton, VideoUploadButton, adminInput } from './parts'

const textFields = [
  ['label', 'Small label'],
  ['title', 'Title'],
  ['tagline', 'Tagline'],
  ['ctaText', 'Button text'],
  ['ctaLink', 'Button link'],
  ['videoSrc', 'Video link (empty = photo only)'],
  ['mobileVideoSrc', 'Mobile video link (optional)'],
] as const

export function HeroSlidesEditor({ slides, onChange }: { slides: HeroSlideContent[]; onChange: (slides: HeroSlideContent[]) => void }) {
  // Until the owner saves their own, show the built-in slides as the starting point.
  const list: HeroSlideContent[] = slides.length ? slides : defaults.map(({ id: _id, ...slide }) => slide)
  const patch = (i: number, change: Partial<HeroSlideContent>) => onChange(list.map((s, n) => (n === i ? { ...s, ...change } : s)))

  return (
    <AdminCard title="Homepage hero slides">
      <div className="flex flex-col gap-6">
        {list.map((slide, i) => (
          <div key={i} className="grid gap-4 border-b border-line pb-6 sm:grid-cols-2">
            <div className="flex items-center gap-4 sm:col-span-2">
              <img src={slide.poster} alt="" className="aspect-[4/5] w-24 object-cover" />
              <ImageUploadButton max={1} label="Replace photo" onUploaded={(urls) => urls[0] && patch(i, { poster: urls[0], mobilePoster: '', videoSrc: '', mobileVideoSrc: '' })} />
              <VideoUploadButton onUploaded={(url) => patch(i, { videoSrc: url, mobileVideoSrc: '' })} />
              {slide.videoSrc ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => patch(i, { videoSrc: '', mobileVideoSrc: '' })}>
                  Delete video
                </Button>
              ) : null}
              {list.length > 1 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => onChange(list.filter((_, n) => n !== i))}>
                  Remove slide
                </Button>
              )}
            </div>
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
