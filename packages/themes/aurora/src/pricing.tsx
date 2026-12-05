import { defaultTheme } from '@educore/theme-default'
import type { HomeContent, HomePageProps } from '@educore/ui/theme'
import { Faq } from './home'
import { A, WhatsAppIcon, waLink } from './parts'

// CloudCadre pricing page (/pricing). One job: what it costs and when it starts, then join or ask a person.
// Design guide version 13 (plan/15 §4, §15). Surfaces: header white -> batch ticket on paper -> questions about paying white -> footer paper.
// It shares the home page's wrapper class (`mk-home`), so the ticket, FAQ and button styles in mk.css apply.

/**
 * The week as two lines ("Live class · Sat–Sun, 11 am to 2 pm"). Phones show these instead of times squeezed into seven
 * cells. Days of one kind share one time.
 */
function slots(week: NonNullable<HomeContent['batch']>['week']) {
  return ([['class', 'Live class'], ['lab', 'Practice']] as const).flatMap(([kind, name]) => {
    const days = week.filter((d) => d.kind === kind)
    const first = days[0]
    if (!first) return []
    const run = days.every((d, i) => week.indexOf(d) === week.indexOf(first) + i)
    const when = run && days.length > 1 ? `${first.day}–${days[days.length - 1]!.day}` : days.map((d) => d.day).join(', ')
    return [{ kind, name, when: first.time ? `${when}, ${first.time.join(' to ')}` : when }]
  })
}

/** The batch ticket with three pictures. The date as a calendar, the week as a timetable, the fee as one number. */
function Batch({ c, wa }: { c: NonNullable<HomeContent['batch']>; wa: string | null }) {
  return (
    <section className="sec batch" id="batch" aria-labelledby="bt-h">
      <div className="wrap">
        <div className="head"><h1 className="h2" id="bt-h">{c.title}</h1></div>
        <div className="ticket">
          <div className="cal">
            <span className="mo">{c.month}</span>
            <span className="d">{c.day}</span>
            <span className="label">{c.length}</span>
          </div>
          <div>
            <p className="label tk-h">Your week</p>
            <ul className="week" aria-label="Weekly schedule">
              {c.week.map((d) => (
                <li key={d.day} className={d.kind === 'class' ? 'on' : d.kind === 'lab' ? 'lab' : undefined}>
                  <span className="dn">{d.day}</span>
                  <span className="cell" aria-label={d.kind === 'free' ? 'free' : undefined}>
                    {d.time ? <>{d.time[0]}<br />{d.time[1]}</> : '–'}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="slots">
              {slots(c.week).map((s) => <div key={s.kind}><dt><i className={`k-${s.kind}`} />{s.name}</dt><dd>{s.when}</dd></div>)}
            </dl>
            <p className="legend"><span><i className="k-class" />Live class</span><span><i className="k-lab" />Practice</span><span>Every class is recorded</span></p>
          </div>
          <div className="fee">
            <p className="label tk-h">{c.fee.title}</p>
            <span className="num">{c.fee.amount}<small>{c.fee.per}</small></span>
            <p className="small">{c.fee.alt}</p>
            <A className="btn" href={c.join.href}>{c.join.label}</A>
            {wa && <a className="link" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon />Ask on WhatsApp</a>}
          </div>
        </div>
      </div>
    </section>
  )
}

export function PricingPage({ brand, content }: HomePageProps) {
  // The app sends visitors here only when there is a batch to price.
  if (!content?.batch) return <defaultTheme.HomePage brand={brand} />
  const { batch, talk } = content
  return (
    <div className="mk mk-home">
      <Batch c={batch} wa={waLink(brand)} />
      {talk && batch.faq.length > 0 && <Faq c={{ ...talk, faqTitle: batch.faqTitle, faq: batch.faq }} brand={brand} />}
    </div>
  )
}
