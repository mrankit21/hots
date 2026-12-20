import { RefreshCcw, ShieldCheck, Truck } from 'lucide-react'
import { Link } from 'react-router'

import type { HomeSectionId } from '../../shared/types'
import { money } from '../lib/format'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { BrandTicker } from '../components/BrandTicker'
import { NewsletterBand } from '../components/Footer'
import { BrandStory } from '../components/home/BrandStory'
import { ClientStories } from './Phase6'
import { HomeFaq, HomeSections } from '../components/home/HomeSections'
import { FeaturedCollections } from '../components/home/FeaturedCollections'
import { InstagramGallery } from '../components/home/InstagramGallery'
import { NewArrivalsCarousel } from '../components/home/NewArrivalsCarousel'
import { SectionCover } from '../components/home/SectionCover'
import { SignatureCampaign } from '../components/home/SignatureCampaign'
import { WhatsAppGroup } from '../components/home/WhatsAppGroup'
import { TestimonialsSlider } from '../components/home/TestimonialsSlider'
import { HeroSlider } from '../components/hero/HeroSlider'
import { ProductCard } from '../components/ProductCard'
import { Container, Reveal } from '../components/ui'

/**
 * Homepage, top to bottom:
 * hero → ticker → collections → new arrivals → brand story → signature film →
 * best sellers → service strip → testimonials → instagram → newsletter → footer (+ animated HOTS closing).
 */
export function Home() {
  const { settings, categories, products } = useStore()
  const on = (id: HomeSectionId) => !settings.hiddenSections?.includes(id)
  useSeo('HOTS — House of the Sarees | Premium Indian Ethnic Fashion', settings.heroText)

  const sorted = [...products].sort((a, b) => b.createdAt - a.createdAt)
  const fresh = sorted.filter((p) => p.isNew)
  const newArrivals = (fresh.length ? fresh : sorted).slice(0, 8)
  const sellers = products.filter((p) => p.bestseller)
  const bestsellers = (sellers.length ? sellers : products.filter((p) => p.featured)).slice(0, 4)

  const trustPoints = [
    { icon: Truck, title: `Complimentary shipping over ${money(settings.freeShippingAt)}`, body: 'Carefully packed in recycled boxes.' },
    { icon: ShieldCheck, title: settings.codEnabled ? 'Cash on Delivery available' : 'Secure checkout', body: settings.codEnabled ? 'Pay at your doorstep across India.' : 'Safe, encrypted payments.' },
    { icon: RefreshCcw, title: 'Easy 7-day returns', body: 'Not the right drape? We will make it right.' },
  ]

  return (
    <>
      <HeroSlider />
      <BrandTicker />

      {on('collections') && <FeaturedCollections categories={categories} />}
      {on('arrivals') && (
        <>
          <SectionCover id="arrivals" />
          <NewArrivalsCarousel products={newArrivals} />
        </>
      )}
      <HomeSections />
      <BrandStory />
      <ClientStories />
      <SignatureCampaign />

      {on('bestsellers') && bestsellers.length > 0 && (
        <>
        <SectionCover id="bestsellers" />
        <section className="pt-20 sm:pt-32" aria-labelledby="bestsellers-heading">
          <Container>
            <Reveal>
              <div className="mx-auto max-w-2xl text-center">
                <p className="eyebrow text-bronze">Loved and re-ordered</p>
                <h2 id="bestsellers-heading" className="font-display mt-4 text-[33px] leading-[1.02] sm:text-[48px]">
                  Best Sellers
                </h2>
              </div>
            </Reveal>
            <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {bestsellers.map((p, i) => (
                <ProductCard key={p.slug} product={p} index={i} />
              ))}
            </div>
            <div className="mt-14 flex justify-center">
              <Link to="/shop" className="inline-flex h-12 items-center border border-fg/70 px-9 text-[11px] font-medium uppercase tracking-[0.3em] text-fg transition-colors duration-500 hover:bg-fg hover:text-ivory">
                Explore the full collection
              </Link>
            </div>
          </Container>
        </section>
        </>
      )}

      <section className="pt-20 sm:pt-32" aria-label="Our promises">
        <Container>
          <ul className="grid gap-5 border-y border-line py-7 sm:grid-cols-3">
            {trustPoints.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-accent">
                  <Icon className="size-[17px]" strokeWidth={1.6} />
                </span>
                <div>
                  <p className="text-[13.5px] font-medium">{title}</p>
                  <p className="mt-0.5 text-[12.5px] text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <TestimonialsSlider items={settings.testimonials} />
      <InstagramGallery />
      <WhatsAppGroup />
      <HomeFaq />
      <NewsletterBand />
    </>
  )
}
