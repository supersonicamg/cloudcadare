// Sign-up and sign-in with email + password, shared by the academy app and the console.
// There is no mail server, so nothing here is verified: an email address or WhatsApp number is what the person typed.
import { z } from 'zod'
import { normaliseWhatsapp } from './phone'

export * from './phone'

export const PASSWORD_MIN = 8
/** Supabase Auth (bcrypt) ignores anything past 72 characters, so it rejects longer passwords. */
export const PASSWORD_MAX = 72

export type AccountField = 'name' | 'email' | 'whatsapp' | 'password' | 'code'
export interface AccountError { error: string; field?: AccountField }
type Parsed<T> = { ok: true; data: T } | ({ ok: false } & AccountError)

/** Only a path on this site. "//host" and "/\host" are read by browsers as another site. */
export function safeNext(raw: unknown): string {
  return typeof raw === 'string' && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(raw) ? raw : '/'
}

const text = (form: FormData, key: string) => String(form.get(key) ?? '')

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.').max(254, 'Enter a valid email address.'))

/** A password being chosen (sign-up or reset). */
const newPassword = z.string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters.`)

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Keep your name under 80 characters.'),
  email,
  whatsapp: z.string().transform((raw, ctx) => {
    const n = normaliseWhatsapp(raw)
    if (n) return n
    ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit mobile number, or start with + and your country code.' })
    return z.NEVER
  }),
  password: newPassword,
})

/** The form behind a personal invite link: the address comes from the invite, the number is optional. */
const inviteSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Keep your name under 80 characters.'),
  whatsapp: z.string().transform((raw, ctx) => {
    if (!raw.trim()) return null
    const n = normaliseWhatsapp(raw)
    if (n) return n
    ctx.addIssue({ code: 'custom', message: 'Enter a 10-digit mobile number, or start with + and your country code. You can also leave it empty.' })
    return z.NEVER
  }),
  password: newPassword,
})

const resetRequestSchema = z.object({ email })
const resetSchema = z.object({
  email,
  // Spaces are dropped: a code copied from an email often brings one along.
  code: z.string().transform((s) => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'Enter the 6 digits from the email.')),
  password: newPassword,
})

// No length rule beyond "not empty": an older password must still be able to sign in.
const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.').max(PASSWORD_MAX, 'Wrong email or password.') })

function parse<T>(schema: z.ZodType<T>, form: FormData, keys: AccountField[]): Parsed<T> {
  const r = schema.safeParse(Object.fromEntries(keys.map((k) => [k, text(form, k)])))
  if (r.success) return { ok: true, data: r.data }
  const issue = r.error.issues[0]!
  return { ok: false, error: issue.message, field: issue.path[0] as AccountField }
}

export const parseSignUp = (form: FormData) => parse(signUpSchema, form, ['name', 'email', 'whatsapp', 'password'])
export const parseInvite = (form: FormData) => parse(inviteSchema, form, ['name', 'whatsapp', 'password'])
export const parseLogin = (form: FormData) => parse(loginSchema, form, ['email', 'password'])
export const parseResetRequest = (form: FormData) => parse(resetRequestSchema, form, ['email'])
export const parseReset = (form: FormData) => parse(resetSchema, form, ['email', 'code', 'password'])

/** What to tell the person when Supabase Auth refuses. */
export function describeAuthError(e: { code?: string; status?: number }, during: 'signup' | 'login'): AccountError {
  if (e.status === 429) return { error: 'Too many tries. Wait a few minutes and try again.' }
  switch (e.code) {
    case 'invalid_credentials': return { error: 'Wrong email or password.' }
    case 'user_already_exists':
    case 'email_exists': return { error: 'An account with this email already exists. Sign in instead.', field: 'email' }
    case 'email_address_invalid': return { error: 'Enter a valid email address.', field: 'email' }
    case 'weak_password': return { error: 'Choose a stronger password.', field: 'password' }
    case 'signup_disabled': return { error: 'New accounts are switched off at the moment.' }
    default: return { error: during === 'signup' ? 'We could not create your account. Try again in a minute.' : 'We could not sign you in. Try again in a minute.' }
  }
}

export * from './learner-list'
