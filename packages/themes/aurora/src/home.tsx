import { defaultTheme } from '@educore/theme-default'
import type { BrandInfo, HomeContent, HomePageProps } from '@educore/ui/theme'
import { PhoneBar, Rail } from './client'
import { Diagram } from './diagrams'
import { A, WhatsAppIcon, waLink } from './parts'

type Content = HomeContent

// CloudCadre home, design guide version 11 (plan/15; reference build plan/mockups/home-v11.html).
//
// Brief. One job: say what this is, who it is for and when it starts, then let the visitor join or talk to a
// person. The fee is not on this page: it lives on /pricing (pricing.tsx; owner, 5 Dec 2026).
// One filled button per view (blue "Join"); WhatsApp is an outline button or a text link. The visitor's
// questions, in order: what is it -> does it work -> what will I learn -> how is it taught -> my doubts.
// Every unit is a picture, one big value and one short line (plan/15 §3). No paragraphs, no arrows in buttons.
//
// Surfaces (plan/15 §4), touching sections never share one:
//   header + hero dark -> placements paper -> program white -> how classes work dark -> FAQ white -> footer dark.
// On phones this page has its own layout (phone.css).
// Images are plain <img>: the photos are remote placeholders until the academy has its own (plan/15 §12).

/** 1. Hero: the H1, one line, the facts (when, what time), the one filled button, and a photo that fades into the dark. */
function Hero({ c, wa }: { c: Content['hero']; wa: string | null }) {
  return (
    <section className="hero dark" id="hero" aria-labelledby="h1">
      <div className="hero-copy">
        <h1 className="t-display" id="h1">{c.headline}</h1>
        <p className="t-lead">{c.lead}</p>
        <ul className="hfacts">
          {c.facts.map((f) => (
            <li key={f.label}>
              <span className="t-label">{f.label}</span>
              <b className="t-h3">{f.value}</b>
            </li>
          ))}
        </ul>
        <div className="hero-act" id="hero-act">
          <A className="btn" href={c.primaryCta.href}>{c.primaryCta.label}</A>
          {wa && <a className="link" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Ask on WhatsApp</a>}
        </div>
      </div>
      <figure className="hero-ph">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.photo.src} alt={c.photo.alt} style={c.photo.position ? { objectPosition: c.photo.position } : undefined} fetchPriority="high" />
      </figure>
    </section>
  )
}

/** 2. Placements: the model unit. Real faces, real packages, real employers; counted, never averaged. */
function Placements({ c }: { c: NonNullable<Content['placements']> }) {
  const cards = c.items.map((p) => ({
    key: p.name,
    node: (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="f" src={p.photo} alt="" width={240} height={240} loading="lazy" decoding="async" />
        <div className="pc-b">
          <p className="t-h3">₹{p.lpa}<small>LPA</small></p>
          <h3 className="pc-n">{p.name}</h3>
          <p className="t-small">{p.now}</p>
          <span className="co">
            {p.logo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={p.logo} alt={p.company} height={17} loading="lazy" decoding="async" />
              : p.company}
          </span>
        </div>
      </>
    ),
  }))
  return (
    <section className="sec place" id="placements" aria-labelledby="pl-h">
      <div className="wrap">
        <div className="sh">
          <div>
            <h2 className="t-h2" id="pl-h">{c.title}</h2>
            <p className="sum">
              {c.stats.map((s, i) => (
                <span key={s.value}>{i > 0 && ' · '}{s.prefix && `${s.prefix} `}<b>{s.value}</b>{s.label && ` ${s.label}`}</span>
              ))}
            </p>
          </div>
          {/* On phones the logos slide in one line (phone.css); the second list is what makes that loop seamless. */}
          <div className="logos">
            <div className="logo-track">
              {[false, true].map((again) => (
                <ul key={String(again)} aria-label={again ? undefined : 'Employers'} aria-hidden={again || undefined}>
                  {c.logos.map((l) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <li key={l.src} className={l.size}><img src={l.src} alt={again ? '' : l.alt} /></li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
        <Rail className="wall" itemClassName="pc" items={cards} auto />
        <p className="t-small fine">{c.footnote}</p>
      </div>
    </section>
  )
}

/** 3. Program: four month cards, each led by a code-drawn diagram of what you build. */
function Program({ c, syllabus }: { c: NonNullable<Content['program']>; syllabus?: string }) {
  return (
    <section className="sec prog" id="program" aria-labelledby="prog-h">
      <div className="wrap">
        <div className="sh">
          <h2 className="t-h2" id="prog-h">{c.title}</h2>
          {syllabus && <a className="link" href={syllabus}>Full syllabus (PDF)</a>}
        </div>
        <Rail className="months" itemClassName="mc" ordered items={c.months.map((m) => ({
          key: String(m.n),
          node: (
            <>
              <Diagram k={m.diagram} />
              <div className="mc-b">
                <p className="t-label"><b>Month {m.n}</b> · {m.meta}</p>
                <h3 className="t-h3">{m.title}</h3>
                <p className="t-small">{m.line}</p>
              </div>
            </>
          ),
        }))} />
      </div>
    </section>
  )
}

/** 4. How classes work: a photo, one big number, three or four words. */
function How({ c }: { c: NonNullable<Content['how']> }) {
  return (
    <section className="sec how dark" id="how" aria-labelledby="how-h">
      <div className="wrap">
        <div className="sh"><h2 className="t-h2" id="how-h">{c.title}</h2></div>
        <Rail className="nums" auto items={c.tiles.map((t) => ({
          key: t.line,
          node: (
            <>
              <div className="ph">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.image.src} alt={t.image.alt} loading="lazy" />
              </div>
              <b className="t-num">{t.value}</b>
              <p>{t.line}</p>
            </>
          ),
        }))} />
      </div>
    </section>
  )
}

/** 5. Questions before you join: closed questions, and WhatsApp for everything else. */
export function Talk({ c, brand }: { c: NonNullable<Content['talk']>; brand: BrandInfo }) {
  const wa = waLink(brand, c.whatsappMessage)
  return (
    <section className="sec" id="faq" aria-labelledby="faq-h">
      <div className="wrap">
        <div className="faq-grid">
          <div className="sh"><h2 className="t-h2" id="faq-h">{c.faqTitle}</h2></div>
          <div className="faq">
            {c.faq.map((q) => <details key={q.question}><summary>{q.question}</summary><p>{q.answer}</p></details>)}
          </div>
          {wa && <a className="btn btn-line faq-wa" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Ask on WhatsApp</a>}
        </div>
      </div>
    </section>
  )
}

export function HomePage({ brand, content }: HomePageProps) {
  // No content supplied: show the plain fallback page instead of an empty design.
  if (!content) return <defaultTheme.HomePage brand={brand} />
  const wa = waLink(brand)
  return (
    <div className="cc cc-home">
      <Hero c={content.hero} wa={wa} />
      {content.placements && <Placements c={content.placements} />}
      {content.program && <Program c={content.program} syllabus={content.syllabusHref} />}
      {content.how && <How c={content.how} />}
      {content.talk && <Talk c={content.talk} brand={brand} />}
      {content.batch && (
        <PhoneBar title={content.batch.bar.title} line={content.batch.bar.line} trigger="hero-act" whatsapp={wa}>
          <A className="btn" href={content.hero.primaryCta.href}>{content.batch.bar.label}</A>
        </PhoneBar>
      )}
    </div>
  )
}
