import { Link } from 'react-router'

import { brand } from '../../../config/brand'
import { useStore } from '../../lib/store'
import { WhatsAppGlyph } from '../WhatsAppButton'
import { Container, Reveal } from '../ui'

/** "Follow us on WhatsApp" band, styled like the Instagram band. The group link is set in Admin → Website content. */
export function WhatsAppGroup() {
  const { settings } = useStore()
  const link = settings.whatsappGroupLink || brand.whatsappGroupLink

  return (
    <section className="mt-20 bg-espresso py-16 text-ivory sm:mt-32 sm:py-24" aria-labelledby="wa-group-heading">
      <Container>
        <Reveal>
          <p className="eyebrow text-gold">Join our community</p>
          <h2 id="wa-group-heading" className="font-display mt-4 text-balance text-[40px] uppercase leading-[0.98] tracking-[0.01em] sm:text-[64px]">
            Follow us <br className="sm:hidden" />on WhatsApp
          </h2>
          <p className="mt-6 max-w-xl font-serif text-[21px] italic leading-snug text-ivory/75 sm:text-[25px]">
            Join the House of the Sarees group for new arrivals, festive edits and offers, shared first on WhatsApp.
          </p>
          <div className="mt-8 flex flex-col items-stretch gap-4 sm:flex-row sm:items-center">
            {link && (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-14 items-center justify-center gap-3 bg-[#25D366] px-8 text-[12px] font-medium uppercase tracking-[0.26em] text-white transition-transform duration-300 hover:scale-[1.02]"
              >
                <WhatsAppGlyph className="size-5" />
                Join WhatsApp group
              </a>
            )}
            <Link
              to="/video-call"
              className="inline-flex h-14 items-center justify-center gap-4 border border-ivory/60 px-8 text-[12px] font-medium uppercase tracking-[0.26em] text-ivory transition-colors duration-500 hover:bg-ivory hover:text-ink"
            >
              Book your video call appointment <span aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
