// Pure helpers for turning a stored template into an email (no I/O, unit tested).

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Replaces {{a.b}} with vars["a.b"]. Unknown names become empty text, never an error; values are plain text. */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_m, name: string) => vars[name] ?? '')
}

/** Plain text to simple, safe HTML: escaped, paragraphs for blank lines, and https links made clickable. */
export function textToHtml(text: string): string {
  const para = (p: string) =>
    `<p>${escapeHtml(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}">${u}</a>`)}</p>`
  return text.trim().split(/\n{2,}/).map(para).join('\n')
}

/** A display name that is safe inside a `"Name" <address>` header. */
export const safeDisplayName = (name: string) => name.replace(/["<>\r\n\\]/g, '').trim().slice(0, 80) || 'Academy'

/** The email someone gets when staff add them to the learner list: sign up with this address and the course opens. */
export function inviteEmail(v: { academy: string; course: string; name: string | null; email: string; origin: string }) {
  const signUp = `${v.origin}/signup?email=${encodeURIComponent(v.email)}`
  const logIn = `${v.origin}/login`
  const hi = `Hi ${v.name?.trim().split(/\s+/)[0] || 'there'},`
  const news = `${v.academy} has given you access to ${v.course}. There is nothing to pay.`
  const how = `Create your account with this email address (${v.email}). We will send you a 6-digit code, and your course opens when you enter it.`
  const button = 'display:inline-block;padding:12px 22px;background:#111827;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:bold'
  return {
    subject: `You have access to ${v.course}`.replace(/[\r\n]+/g, ' ').slice(0, 200),
    text: `${hi}\n\n${news}\n\n${how}\n\nCreate your account: ${signUp}\n\nAlready have an account? Log in with the same email: ${logIn}`,
    html: [
      `<p>${escapeHtml(hi)}</p>`,
      `<p>${escapeHtml(news)}</p>`,
      `<p>${escapeHtml(how)}</p>`,
      `<p><a href="${escapeHtml(signUp)}" style="${button}">Create your account</a></p>`,
      `<p>Already have an account? <a href="${escapeHtml(logIn)}">Log in</a> with the same email.</p>`,
    ].join('\n'),
  }
}
