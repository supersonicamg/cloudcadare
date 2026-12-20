// "Can they get in?" in one sentence, with the one thing staff can do about it (plan/20 §6). Pure: the pages read the
// facts, this picks the first line that is true. The order below is the order of urgency.

import { daysBetween, dayIn, SLIPPING_DAYS } from './index'

export type PersonAction =
  | 'unsuspend' | 'check_payment' | 'copy_link' | 'resend' | 'switch_on' | 'give_access' | 'extend' | 'choose_batch' | 'whatsapp'

export type PersonTone = 'bad' | 'warn' | 'wait' | 'ok'

export interface PersonFacts {
  suspended: boolean
  hasAccount: boolean
  /** A payment screenshot waiting for staff. */
  payment: { amount: string } | null
  /** An invite that has not been used. */
  invite: { expired: boolean; sentDaysAgo: number; failed: boolean; expiresAt: string | null } | null
  access: { expiresAt: string | null; hasBatch: boolean; courseUsesBatches: boolean }[]
  lastActivityAt: string | null
  joinedAt: string | null
}

export interface PersonStatus {
  text: string
  action: PersonAction | null
  tone: PersonTone
  /** Belongs in the "Needs help" list. */
  needs: boolean
}

/** Ending within this many days is worth saying before it happens. */
export const ENDING_DAYS = 7

const days = (n: number) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`)
const shortDay = (iso: string, timeZone: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone }).format(new Date(iso))
const say = (text: string, action: PersonAction | null, tone: PersonTone, needs = tone !== 'ok'): PersonStatus => ({ text, action, tone, needs })

export function personStatus(f: PersonFacts, now: number, timeZone = 'Asia/Kolkata'): PersonStatus {
  if (f.suspended) return say('Account suspended', 'unsuspend', 'warn', false)
  if (f.payment) return say(`Paid ${f.payment.amount}, waiting for you to check`, 'check_payment', 'bad')

  const live = f.access.filter((a) => !a.expiresAt || Date.parse(a.expiresAt) > now)

  if (!live.length && f.invite) {
    if (f.invite.failed) return say('The invite email could not be delivered', 'copy_link', 'bad')
    if (f.hasAccount) return say('Has an account, but access is not switched on', 'switch_on', 'bad')
    if (f.invite.expired) return say('Invite expired before they joined', 'resend', 'bad')
    return say(`Invited ${days(f.invite.sentDaysAgo)}, has not joined`, 'resend', f.invite.sentDaysAgo >= 2 ? 'warn' : 'wait')
  }

  if (!live.length) {
    if (f.access.length) {
      const last = f.access.map((a) => a.expiresAt!).sort().at(-1)!
      return say(`Access ended on ${shortDay(last, timeZone)}`, 'extend', 'warn')
    }
    return say('Has an account, no access yet', 'give_access', 'warn')
  }

  if (live.some((a) => a.courseUsesBatches && !a.hasBatch)) return say('Has access, but sees no class recordings', 'choose_batch', 'bad')

  const ends = live.map((a) => a.expiresAt).filter((x): x is string => Boolean(x)).sort()[0]
  if (ends && ends === live.map((a) => a.expiresAt ?? '9999').sort()[0]) {
    const left = daysBetween(dayIn(now, timeZone), dayIn(ends, timeZone))
    if (left <= ENDING_DAYS) return say(left <= 0 ? 'Access ends today' : left === 1 ? 'Access ends tomorrow' : `Access ends in ${left} days`, 'extend', 'warn')
  }

  if (f.lastActivityAt) {
    const away = daysBetween(dayIn(f.lastActivityAt, timeZone), dayIn(now, timeZone))
    if (away >= SLIPPING_DAYS) return say(`Has not studied for ${away} days`, 'whatsapp', 'warn')
    return say(away <= 0 ? 'Studied today' : away === 1 ? 'Studied yesterday' : `Studied ${away} days ago`, null, 'ok', false)
  }
  const since = f.joinedAt ? daysBetween(dayIn(f.joinedAt, timeZone), dayIn(now, timeZone)) : 0
  if (since >= SLIPPING_DAYS) return say('Has access, has not started', 'whatsapp', 'warn')
  return say('Has access', null, 'ok', false)
}
