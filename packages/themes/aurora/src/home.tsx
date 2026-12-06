import type { CSSProperties } from 'react'
import { defaultTheme } from '@educore/theme-default'
import type { BrandInfo, HomeContent, HomePageProps } from '@educore/ui/theme'
import { CountUp, HowLoop, LabTile, Marquee, ProgramTabs, Seen, StoryCard } from './home-client'
import { A, WhatsAppIcon, waLink } from './parts'
import { TopicIcon, topicName, topicVars } from './topics'

type Content = HomeContent

// CloudCadre home, design guide version 13, "In motion" (plan/15; reference build plan/mockups/home-v15.html, hero 1).
//
// Brief. One job: show what the one program (CEAP) is and let the visitor join it or talk to a person. One filled
// button per view ("Join the program"); WhatsApp is an outline button or a text link. The visitor's questions, in
// order: what is it -> how big is it -> what will I learn each month -> how is it taught -> can I really do it ->
// does it work for people like me -> my doubts. No timetable, no fee and no batch date here: they are on /pricing.
// Everything that can be clicked to go deeper is a link (`#month-N` opens that month in the program section).
//
// Surfaces (plan/15 §4), touching sections never share one:
//   header white -> hero sky -> facts white -> program paper -> how you learn white -> labs paper -> learners sky
//   -> FAQ white -> closing band blue -> footer paper.
// Motion lives in home-client.tsx; the server renders the final state of everything.
// Images are plain <img>: the learner photos come from a remote account until the academy has its own (plan/15 §12).

/** 1. Hero: the H1, one line, the one filled button, and the story card that plays the four months. */
function Hero({ c, months }: { c: Content['hero']; months?: NonNullable<Content['program']>['months'] }) {
  return (
    <section className="hero" aria-labelledby="h1">
      <div className={`wrap split${months ? '' : ' solo'}`}>
        <div>
          <h1 className="h1" id="h1">{c.headline}</h1>
          <p className="lead">{c.lead}</p>
          <div className="cta">
            <A className="btn" href={c.primaryCta.href}>{c.primaryCta.label}</A>
            <A className="link" href={c.more.href}>{c.more.label}</A>
          </div>
        </div>
        {months && <StoryCard months={months} />}
      </div>
    </section>
  )
}

/** 2. Facts that count up, then the tools. Every number and every tool opens the part of the page it is about. */
function Facts({ c }: { c: NonNullable<Content['numbers']> }) {
  return (
    <Seen as="section" className="facts" aria-label="The program in numbers">
      <div className="wrap">
        <ul className="nums">
          {c.items.map((n) => (
            <li key={n.label}>
              <A href={n.href}><CountUp to={n.value} /><span>{n.label}</span></A>
            </li>
          ))}
        </ul>
        <div className="tools" id="tools">
          <p className="label">{c.toolsTitle}</p>
          <ul>
            {c.tools.map((t, i) => (
              <li key={t.topic} style={{ '--i': i } as CSSProperties}>
                <A href={`#month-${t.month}`} style={topicVars(t.topic)}>
                  <span className="lg"><TopicIcon topic={t.topic} /></span>{topicName(t.topic)}
                </A>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Seen>
  )
}

/** 3. The program, month by month: tabs and a timeline that draws itself. */
function Program({ c, syllabus }: { c: NonNullable<Content['program']>; syllabus?: string }) {
  const more = syllabus ? { label: 'Full syllabus (PDF)', href: syllabus } : c.outline
  return (
    <section className="sec plan" id="program" aria-labelledby="plan-h">
      <div className="wrap">
        <div className="head">
          <div><h2 className="h2" id="plan-h">{c.title}</h2><p className="lead">{c.lead}</p></div>
          <A className="link" href={more.href}>{more.label}</A>
        </div>
        <ProgramTabs months={c.months} />
      </div>
    </section>
  )
}

/** 4. How you learn: the same four steps for every topic. Says how, never when. */
function How({ c }: { c: NonNullable<Content['how']> }) {
  return (
    <section className="sec" id="how" aria-labelledby="how-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="how-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <HowLoop steps={c.steps} />
      </div>
    </section>
  )
}

/** 5. Labs: four cards whose terminals type the lab's own command. */
function Labs({ c }: { c: NonNullable<Content['labs']> }) {
  return (
    <section className="sec plan" id="labs" aria-labelledby="lab-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="lab-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <div className="labs">{c.items.map((l, i) => <LabTile key={l.title} lab={l} index={i} />)}</div>
      </div>
    </section>
  )
}

/** 6. Learners: real faces, real packages, counted and never averaged; two rows slide past. */
function Learners({ c }: { c: NonNullable<Content['placements']> }) {
  return (
    <section className="sec learners" id="learners" aria-labelledby="pl-h">
      <div className="wrap">
        <div className="head">
          <div>
            <h2 className="h2" id="pl-h">{c.title}</h2>
            <dl className="stats">
              {c.stats.map((s) => <div key={s.label}><dt className="sr">{s.label}</dt><dd><CountUp to={s.value} prefix={s.prefix} suffix={s.suffix} /><span>{s.label}</span></dd></div>)}
            </dl>
          </div>
        </div>
      </div>
      <Marquee items={c.items} footnote={c.footnote} />
    </section>
  )
}

/** 7. Questions before you join: native details, each answer with a link to where it goes deeper, and WhatsApp for the rest. */
export function Faq({ c, brand }: { c: NonNullable<Content['talk']>; brand: BrandInfo }) {
  const wa = waLink(brand, c.whatsappMessage)
  return (
    <section className="sec" id="faq" aria-labelledby="faq-h">
      <div className="wrap faq-grid">
        <div className="faq-side">
          <h2 className="h2" id="faq-h">{c.faqTitle}</h2>
          <p className="lead">{c.faqLead}</p>
          {wa && <a className="btn btn-line" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Ask on WhatsApp</a>}
        </div>
        <div className="faq">
          {c.faq.map((q) => (
            <details key={q.question}>
              <summary>{q.question}</summary>
              <p>{q.answer}{q.link && <> <A className="more" href={q.link.href}>{q.link.label}</A></>}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

/** 8. Closing band: the last call to act, the page's second view of the one filled button. */
export function End({ c, join, wa }: { c: NonNullable<Content['end']>; join: Content['hero']['primaryCta']; wa: string | null }) {
  return (
    <section className="end" aria-labelledby="end-h">
      <div className="wrap">
        <div><h2 className="h2" id="end-h">{c.title}</h2><p className="lead">{c.lead}</p></div>
        <div className="acts">
          <A className="btn" href={join.href}>{join.label}</A>
          {wa && <a className="link" href={wa} target="_blank" rel="noopener noreferrer">{c.askLabel}</a>}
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
    <div className="mk mk-home">
      <Hero c={content.hero} months={content.program?.months} />
      {content.numbers && <Facts c={content.numbers} />}
      {content.program && <Program c={content.program} syllabus={content.syllabusHref} />}
      {content.how && <How c={content.how} />}
      {content.labs && <Labs c={content.labs} />}
      {content.placements && <Learners c={content.placements} />}
      {content.talk && <Faq c={content.talk} brand={brand} />}
      {content.end && <End c={content.end} join={content.hero.primaryCta} wa={wa} />}
    </div>
  )
}
