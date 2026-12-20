// Parsing of a pasted learner list (plan/16 §4.4). Pure, so the form can preview it and the server action can use the
// exact same rules. Matching later is exact on lower(trim(email)): there are no wildcards and no whole-domain entries.

import { normaliseWhatsapp } from './phone'

export const LIST_MAX = 500
const EMAIL = /^[^@\s,;*%?\\]+@[^@\s,;*%?]+\.[^@\s,;*%?]+$/

export interface ListEntry { email: string; name?: string; phone?: string }
export interface ParsedList { valid: ListEntry[]; invalid: string[]; repeats: string[]; tooMany: boolean }

/**
 * Accepts what people paste: one address per line, several separated by commas, semicolons, tabs or spaces, a column
 * copied from a spreadsheet, or CSV lines like `anita@example.com,Anita Desai`. On a line with one address, the rest of
 * the line is the name; on a line with several addresses, all of it is addresses.
 */
export function parseLearnerList(raw: string): ParsedList {
  const valid: ListEntry[] = []
  const invalid: string[] = []
  const repeats: string[] = []
  const seen = new Set<string>()
  const add = (email: string, name?: string, phone?: string) => {
    const e = email.trim().toLowerCase().replace(/^["'<]+|["'>]+$/g, '')
    if (!EMAIL.test(e) || e.length > 254) { invalid.push(e); return }
    if (seen.has(e)) { repeats.push(e); return }
    seen.add(e)
    const n = name?.trim().replace(/^["']+|["']+$/g, '').slice(0, 120)
    valid.push({ email: e, ...(n ? { name: n } : {}), ...(phone ? { phone } : {}) })
  }

  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text) continue
    const tokens = text.split(/[\s,;\t]+/).filter(Boolean)
    const withAt = tokens.filter((t) => t.includes('@'))
    if (withAt.length <= 1) {
      // `email, name, phone` or just `email`. A line with no "@" at all is one wrong entry, not several.
      const at = tokens.findIndex((t) => t.includes('@'))
      if (at === -1) { invalid.push(text.slice(0, 120)); continue }
      let rest = tokens.filter((_t, i) => i !== at).join(' ')
      // A mobile number anywhere in the rest of the line, however it is spaced, is not part of the name.
      const number = /\+?\d[\d ().-]{7,}\d/.exec(rest)?.[0]
      const phone = number ? normaliseWhatsapp(number) : null
      if (number && phone) rest = rest.replace(number, ' ').replace(/\s+/g, ' ').trim()
      add(tokens[at]!, rest || undefined, phone ?? undefined)
    } else {
      for (const t of tokens) add(t)
    }
  }
  return { valid: valid.slice(0, LIST_MAX), invalid, repeats, tooMany: valid.length > LIST_MAX }
}

// Domains people mistype. Only suggested, never changed by itself.
const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.cm': 'gmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'rediffmail.con': 'rediffmail.com',
}

/** "anita@gmial.com" -> "anita@gmail.com", or null when nothing looks mistyped. */
export function suggestEmail(email: string): string | null {
  const at = email.lastIndexOf('@')
  const better = TYPOS[email.slice(at + 1)]
  return at > 0 && better ? `${email.slice(0, at + 1)}${better}` : null
}
