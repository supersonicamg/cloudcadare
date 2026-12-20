import { createHmac, timingSafeEqual } from 'node:crypto'

// The personal link in an invite (plan/20 §6). Nothing is stored: the token names one row of the invite list and says
// until when it works, signed with a server secret. It stops working by itself once the person joins or is removed,
// because the row is no longer "waiting".

export const INVITE_DAYS = 14
const DAY_MS = 86_400_000
/** Not a dot: the app's router leaves alone any address with a dot in it, taking it for a file. */
const SEP = '~'

const sign = (body: string, secret: string) => createHmac('sha256', `invite-link:${secret}`).update(body).digest('base64url')

export function makeInviteToken(listId: string, secret: string, now = Date.now()): string {
  const body = `${listId}${SEP}${(now + INVITE_DAYS * DAY_MS).toString(36)}`
  return `${body}${SEP}${sign(body, secret)}`
}

export type InviteRead = { listId: string } | { problem: 'bad' | 'expired' }

export function readInviteToken(token: string, secret: string, now = Date.now()): InviteRead {
  const parts = token.split(SEP)
  if (parts.length !== 3) return { problem: 'bad' }
  const [listId, until, given] = parts as [string, string, string]
  if (!/^[0-9a-f-]{36}$/i.test(listId)) return { problem: 'bad' }
  const want = Buffer.from(sign(`${listId}${SEP}${until}`, secret))
  const got = Buffer.from(given)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { problem: 'bad' }
  return parseInt(until, 36) > now ? { listId } : { problem: 'expired' }
}
