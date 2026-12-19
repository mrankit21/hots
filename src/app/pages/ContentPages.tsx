import { BrandAnimation } from '../components/BrandAnimation'
import { ChevronDown, Mail, MapPin, Phone, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { faqs, policies, sizeGuide, type PolicyId } from '../../data/pages'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { cx } from '../lib/cx'
import { ResponsiveMedia } from '../components/Media'
import { EditorialPlaceholder } from '../components/Placeholder'
import { Button, ButtonLink, Container, Field, Reveal, inputClass, textareaClass } from '../components/ui'

export function About() {
  const { settings } = useStore()
  useSeo('About Us', settings.storyText.slice(0, 150))
  return (
    <Container className="pt-8 sm:pt-12">
      <div className="max-w-3xl">
        <BrandAnimation place="logoAbout" className="mb-6 max-w-[240px]" />
      <p className="eyebrow text-accent">About HOTS</p>
        <h1 className="font-display mt-4 text-balance text-[39px] leading-[0.95] sm:text-[59px]">
          Six yards of heritage, <em className="font-normal italic text-accent">made for today</em>
        </h1>
        <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-muted">{settings.storyText}</p>
      </div>

      <Reveal className="image-frame relative mt-10 aspect-[16/9] overflow-hidden rounded-[22px]">
        {settings.storyImage || settings.storyImageMobile ? <ResponsiveMedia laptop={settings.storyImage} phone={settings.storyImageMobile} alt={settings.storyTitle} className="size-full object-cover" /> : <EditorialPlaceholder title={settings.storyEyebrow} tone="rose" note="Story visual — upload yours in Admin → Website content" />}
      </Reveal>

      <div className="mt-16 grid gap-10 lg:grid-cols-3">
        {[
          { n: '01', title: 'Handloom first', text: 'Every piece begins on a handloom or in a weaver’s home studio. We never compromise on the craft, even when it means smaller collections.' },
          { n: '02', title: 'Fair to every hand', text: 'We buy directly from weaver families and pay fairly, on time. When you wear HOTS, you support the people behind the weave.' },
          { n: '03', title: 'Made to be kept', text: 'Our design language is quiet and timeless. Pieces you can wear for a wedding this year and pass on a generation later.' },
        ].map((v, i) => (
          <Reveal key={v.n} delay={i * 0.07}>
            <div className="border-t border-line pt-5">
              <p className="font-display text-[24px] leading-none text-accent">{v.n}</p>
              <h2 className="font-display mt-3 text-[32px] leading-none">{v.title}</h2>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">{v.text}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <div className="mt-16 grid gap-6 rounded-[22px] bg-surface-2/70 p-7 sm:grid-cols-4 sm:p-10">
        {[
          ['4', 'Weaving clusters'],
          ['100%', 'Handloom-first range'],
          ['12+', 'Handloom cooperatives'],
          ['7-day', 'Easy returns'],
        ].map(([value, label]) => (
          <div key={label}>
            <p className="font-display text-[36px] leading-none">{value}</p>
            <p className="mt-2 text-[12.5px] text-muted">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 flex flex-wrap items-center gap-3">
        <ButtonLink to="/shop" size="lg">
          Shop the collection
        </ButtonLink>
        <ButtonLink to="/contact" variant="secondary" size="lg">
          Get in touch
        </ButtonLink>
      </div>
    </Container>
  )
}

export function Contact() {
  const { settings } = useStore()
  useSeo('Contact Us')
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [note, setNote] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const body = encodeURIComponent(`${form.message}\n\n— ${form.name}, ${form.email}`)
    window.location.href = `mailto:${settings.contactEmail}?subject=${encodeURIComponent(form.subject || 'Enquiry from the HOTS website')}&body=${body}`
    setNote('Opening your email app with this message ready to send.')
  }

  return (
    <Container className="pt-8 sm:pt-12">
      <p className="eyebrow text-accent">We are here to help</p>
      <h1 className="font-display mt-3 text-[39px] leading-none sm:text-[52px]">Contact Us</h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p className="max-w-md text-[15px] leading-relaxed text-muted">
            Questions about a weave, an order or a custom fit? Our studio team replies to every message, Monday to Saturday, 10 AM to 6 PM IST.
          </p>
          <ul className="mt-8 flex flex-col gap-5">
            <li className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-accent">
                <Mail className="size-[18px]" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-[12px] font-medium tracking-wide text-muted">Email</p>
                <a href={`mailto:${settings.contactEmail}`} className="text-[15px] hover:text-accent">
                  {settings.contactEmail}
                </a>
              </div>
            </li>
            <li className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-accent">
                <Phone className="size-[18px]" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-[12px] font-medium tracking-wide text-muted">Phone / WhatsApp</p>
                <a href={`tel:${settings.contactPhone.replace(/\s/g, '')}`} className="text-[15px] hover:text-accent">
                  {settings.contactPhone}
                </a>
              </div>
            </li>
            <li className="flex items-start gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-accent">
                <MapPin className="size-[18px]" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-[12px] font-medium tracking-wide text-muted">Studio</p>
                <p className="text-[15px]">{settings.contactAddress}</p>
              </div>
            </li>
          </ul>
          <p className="mt-8 text-[13px] text-muted">
            Looking for order updates?{' '}
            <Link to="/track" className="text-fg underline underline-offset-4 hover:text-accent">
              Track your order
            </Link>{' '}
            or read the{' '}
            <Link to="/faq" className="text-fg underline underline-offset-4 hover:text-accent">
              FAQs
            </Link>
            .
          </p>
        </div>

        <form onSubmit={submit} className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-display text-[30px] leading-none">Send us a message</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Your name">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Email address">
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Subject" className="sm:col-span-2">
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Question about my order" className={inputClass} />
            </Field>
            <Field label="Message" className="sm:col-span-2">
              <textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={textareaClass} />
            </Field>
          </div>
          {note && <p className="mt-4 rounded-control bg-surface-2 px-4 py-3 text-[13px] text-muted">{note}</p>}
          <Button type="submit" className="mt-6">
            Send message
          </Button>
          <p className="mt-3 text-[12px] text-faint">This opens your email app with the message ready to send to {settings.contactEmail}.</p>
        </form>
      </div>
    </Container>
  )
}

export function FAQ() {
  const { settings } = useStore()
  const [open, setOpen] = useState<number | null>(0)
  useSeo('Frequently Asked Questions')
  return (
    <Container className="pt-8 sm:pt-12">
      <div className="max-w-2xl">
        <p className="eyebrow text-accent">Good to know</p>
        <h1 className="font-display mt-3 text-[39px] leading-none sm:text-[52px]">Frequently Asked Questions</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          Everything about weaves, delivery, returns and payments. Still unsure? Write to{' '}
          <a href={`mailto:${settings.contactEmail}`} className="text-fg underline underline-offset-4">
            {settings.contactEmail}
          </a>
          .
        </p>
      </div>
      <ul className="mt-10 max-w-3xl divide-y divide-line border-y border-line">
        {faqs.map((item, i) => {
          const isOpen = open === i
          return (
            <li key={item.q}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)} className="flex w-full items-center justify-between gap-6 py-5 text-left">
                <span className="font-display text-[24px] leading-tight">{item.q}</span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-muted">
                  {isOpen ? <span className="block h-[1.5px] w-3 bg-current" /> : <Plus className="size-3.5" />}
                </span>
              </button>
              {isOpen && <p className="max-w-2xl pb-6 text-[14px] leading-relaxed text-muted">{item.a}</p>}
            </li>
          )
        })}
      </ul>
    </Container>
  )
}

export function PolicyPage({ id }: { id: PolicyId }) {
  const policy = policies[id]
  useSeo(policy.title)
  return (
    <Container className="pt-8 sm:pt-12">
      <div className="max-w-3xl">
        <p className="eyebrow text-accent">Policies · Updated {policy.updated}</p>
        <h1 className="font-display mt-3 text-[38px] leading-none sm:text-[49px]">{policy.title}</h1>
        <p className="mt-5 text-[15.5px] leading-relaxed text-muted">{policy.intro}</p>
      </div>
      <div className="mt-10 max-w-3xl">
        {policy.sections.map((s) => (
          <section key={s.heading} className="border-t border-line py-7">
            <h2 className="font-display text-[28px] leading-none">{s.heading}</h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {s.body.map((line) => (
                <p key={line} className="text-[14px] leading-relaxed text-muted">
                  {line}
                </p>
              ))}
            </div>
          </section>
        ))}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <ButtonLink to="/contact" variant="secondary">
            Questions? Contact us
          </ButtonLink>
        </div>
      </div>
    </Container>
  )
}

export function SizeGuide() {
  useSeo('Size Guide')
  return (
    <Container className="pt-8 sm:pt-12">
      <div className="max-w-2xl">
        <p className="eyebrow text-accent">Find your fit</p>
        <h1 className="font-display mt-3 text-[38px] leading-none sm:text-[49px]">Size Guide</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">Sarees are free size and drape to fit most body types. Lehengas and stitched blouses are sized below.</p>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-[30px] leading-none">Sarees</h2>
        <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-muted">
          Every saree measures 5.5 metres in length and comes with an unstitched blouse piece of 0.8 metres. A blouse can be tailored to your measurements by any local tailor — most sarees are worn at a waist height that suits you best, so there is no fixed size.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-[30px] leading-none">Lehengas</h2>
        <div className="mt-5 overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-line bg-surface-2/60">
                {sizeGuide.lehenga.headers.map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sizeGuide.lehenga.rows.map((row) => (
                <tr key={row[0]} className="border-b border-line last:border-0">
                  {row.map((cell, i) => (
                    <td key={i} className={cx('px-4 py-3 tabular-nums', i === 0 && 'font-medium')}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-faint">All measurements are in inches. Allow 1–2 inches of ease for comfort.</p>
      </section>

      <section className="mt-10 max-w-2xl">
        <h2 className="font-display text-[30px] leading-none">How to measure</h2>
        <ul className="mt-4 flex flex-col gap-2.5">
          {sizeGuide.tips.map((tip) => (
            <li key={tip} className="flex gap-3 text-[14px] leading-relaxed text-muted">
              <span className="mt-[8px] size-1 shrink-0 rounded-full bg-accent" aria-hidden />
              {tip}
            </li>
          ))}
        </ul>
        <p className="mt-6 text-[13.5px] text-muted">
          Need help choosing?{' '}
          <Link to="/contact" className="text-fg underline underline-offset-4 hover:text-accent">
            Message our studio
          </Link>{' '}
          and we will guide you.
        </p>
      </section>
    </Container>
  )
}

// Reusable accordion chevron used by admin mobile lists (kept here so pages stay light).
export function DisclosureIcon({ open }: { open: boolean }) {
  return <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} />
}
