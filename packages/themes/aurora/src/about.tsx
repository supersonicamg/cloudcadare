import type { CSSProperties } from 'react'
import { defaultTheme } from '@educore/theme-default'
import type { AboutContent, AboutPageProps } from '@educore/ui/theme'
import { GoalCard } from './about-client'
import { CountUp, Seen } from './home-client'
import { End } from './home'
import { A, waLink } from './parts'

// CloudCadre About page, design guide version 13 (plan/15; reference build plan/mockups/about-v18.html, direction 1 "The bridge",
// clients grouped). Copy and figures come from AboutContent (apps/academy/lib/aurora-content.ts); several are claims waiting for the
// owner (see the note there).
//
// Brief. One job: say what we are here to do and why a visitor can trust us, then send them to the program. One filled button per view
// ("Join the program"), a text link to the people. The visitor's questions, in order: what is your goal -> how do you reach it -> where
// do you come from -> how big are you -> who runs this -> who else trusts you.
// Surfaces (plan/15 §4), touching sections never share one:
//   header white -> hero sky -> numbers white -> three rules paper -> story white -> people sky -> companies paper -> closing band blue -> footer paper.
// It uses the home page's wrapper (`mk-home`), so the hero, numbers and closing band styles in mk.css apply. About-only styles are `ab-`.

const ICON = {
  build: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 9l3 3-3 3M12 15h5" /></>,
  people: <><circle cx="12" cy="7" r="3" /><circle cx="5" cy="10" r="2.2" /><circle cx="19" cy="10" r="2.2" /><path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6M1.5 18c0-2 1.6-3.6 3.5-3.6M22.5 18c0-2-1.6-3.6-3.5-3.6" /></>,
  result: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /><path d="M14 4l3 3 4-4" /></>,
  bell: <><path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  terminal: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M6 9l3 3-3 3M12 15h5" /></>,
  flag: <path d="M5 21V4h12l-2 4 2 4H5" />,
} as const

const Icon = ({ name, className }: { name: keyof typeof ICON; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{ICON[name]}</svg>
)

/** 1. Hero: the goal as the H1, and the goal drawn as a bridge from theory to the job. */
function Hero({ c }: { c: AboutContent['hero'] }) {
  return (
    <section className="hero" aria-labelledby="h1">
      <div className="wrap split">
        <div>
          <h1 className="h1" id="h1">{c.headline}</h1>
          <p className="lead">{c.lead}</p>
          <div className="cta">
            <A className="btn" href={c.primaryCta.href}>{c.primaryCta.label}</A>
            <A className="link" href={c.more.href}>{c.more.label}</A>
          </div>
        </div>
        <GoalCard g={c.goal} />
      </div>
    </section>
  )
}

/** 2. Numbers that count up. Every number opens the part of the site it is about. */
function Numbers({ c }: { c: AboutContent['numbers'] }) {
  return (
    <Seen as="section" className="facts" aria-label={c.label}>
      <div className="wrap">
        <ul className="nums">
          {c.items.map((n) => (
            <li key={n.label}><A href={n.href}><CountUp to={n.value} suffix={n.suffix} /><span>{n.label}</span></A></li>
          ))}
        </ul>
      </div>
    </Seen>
  )
}

/** 3. How we reach the goal: three rules, one line each. */
function Rules({ c }: { c: AboutContent['rules'] }) {
  return (
    <section className="sec ab-paper" id="goal" aria-labelledby="goal-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="goal-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <ul className="ab-rules">
          {c.items.map((r) => (
            <li key={r.title}>
              <span className="ab-ic"><Icon name={r.icon} /></span>
              <h3 className="h3">{r.title}</h3>
              <p>{r.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** 4. How we got here: a row of four steps on a wide page, a column on a narrow one. The line draws itself when seen. */
function Story({ c }: { c: AboutContent['story'] }) {
  return (
    <section className="sec" id="story" aria-labelledby="story-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="story-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <Seen className="ab-story">
          <ol>
            {c.items.map((s, i) => (
              <li key={s.title} style={{ '--i': i } as CSSProperties}>
                <span className="yr">{s.year}</span>
                <span className="nd"><Icon name={s.icon} /></span>
                <div className="tx"><h3 className="h3">{s.title}</h3><p>{s.text}</p></div>
              </li>
            ))}
          </ol>
        </Seen>
      </div>
    </section>
  )
}

/** 5. The people: a photo when there is one, initials until then. */
function People({ c }: { c: AboutContent['people'] }) {
  return (
    <section className="sec learners" id="people" aria-labelledby="ppl-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="ppl-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <ul className="ab-people">
          {c.items.map((p) => (
            <li key={p.name}>
              {p.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className="ab-pav" src={p.photo} alt="" />
                : <span className="ab-pav" aria-hidden="true">{p.initials}</span>}
              <span><b>{p.name}</b><span className="r">{p.role}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** 6. Companies, in labelled rows. Logos are not links, so they have no hover. */
function Clients({ c }: { c: AboutContent['clients'] }) {
  return (
    <section className="sec ab-paper" id="clients" aria-labelledby="cl-h">
      <div className="wrap">
        <div className="head"><div><h2 className="h2" id="cl-h">{c.title}</h2><p className="lead">{c.lead}</p></div></div>
        <div className="ab-groups">
          {c.groups.map((g) => (
            <div className="ab-group" key={g.title}>
              <h3>{g.title}{g.note && <span>{g.note}</span>}</h3>
              <ul>
                {g.items.map((l) => (
                  <li key={l.name} className="ab-cl" style={{ '--h': `${l.height}px` } as CSSProperties}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={l.logo} alt={l.name} height={l.height} loading="lazy" decoding="async" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {c.footnote && <p className="label ab-foot">{c.footnote}</p>}
      </div>
    </section>
  )
}

export function AboutPage({ brand, content }: AboutPageProps) {
  if (!content) return <defaultTheme.HomePage brand={brand} />
  return (
    <div className="mk mk-home mk-about">
      <Hero c={content.hero} />
      <Numbers c={content.numbers} />
      <Rules c={content.rules} />
      <Story c={content.story} />
      <People c={content.people} />
      <Clients c={content.clients} />
      <End c={content.end} join={content.hero.primaryCta} wa={waLink(brand)} />
    </div>
  )
}
