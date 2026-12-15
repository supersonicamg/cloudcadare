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

/**
 * The email someone gets when staff add them to the learner list: sign up with this address and the course opens.
 * Looks like the v13 pages (plan/15): ink and blue, one filled pill button, a white card on paper. Mail clients ignore
 * most CSS, so it is tables with inline styles, system fonts after Figtree, and no images (nothing to block or break).
 */
export function inviteEmail(v: { academy: string; course: string; name: string | null; email: string; origin: string }) {
  const signUp = `${v.origin}/signup?email=${encodeURIComponent(v.email)}`
  const logIn = `${v.origin}/login`
  const first = v.name?.trim().split(/\s+/)[0] || ''
  const hi = first ? `Hi ${first},` : 'Hi there,'
  const news = `${v.academy} has added you to the course. There is nothing to pay.`
  const steps = [
    `Create your account with this email address: ${v.email}`,
    'You get a 6-digit code by email. Enter it.',
    'Your course opens.',
  ]
  const preheader = 'There is nothing to pay. Create your account with this email and the course opens.'

  const e = escapeHtml
  const font = "Figtree,'Segoe UI',Helvetica,Arial,sans-serif"
  const step = (n: number, t: string) => `<tr>
<td width="36" valign="top" style="padding:0 0 14px 0"><div style="width:28px;height:28px;border-radius:14px;background:#ffffff;color:#0057FB;font:700 14px/28px ${font};text-align:center">${n}</div></td>
<td valign="top" style="padding:3px 0 14px 0;font:400 16px/1.5 ${font};color:#3B4257">${e(t)}</td>
</tr>`

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(`You have access to ${v.course}`)}</title></head>
<body style="margin:0;padding:0;background:#F4F6FA">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F4F6FA">${e(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6FA"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px 4px;font:700 18px/1.3 ${font};color:#0C1226">${e(v.academy)}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #DFE3EC;border-radius:20px;padding:36px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="font:600 15px/1.4 ${font};color:#5D6479;padding-bottom:8px">${e(hi)}</td></tr>
<tr><td style="font:700 28px/1.2 ${font};color:#0C1226;padding-bottom:12px">You have access to ${e(v.course)}</td></tr>
<tr><td style="font:400 16px/1.5 ${font};color:#3B4257;padding-bottom:24px">${e(news)}</td></tr>
<tr><td style="background:#EEF3FF;border-radius:14px;padding:20px 20px 6px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${steps.map((t, i) => step(i + 1, t)).join('\n')}
</table></td></tr>
<tr><td style="padding:28px 0 8px 0">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#0057FB" style="border-radius:999px"><a href="${e(signUp)}" style="display:inline-block;padding:16px 28px;font:600 17px/1 ${font};color:#ffffff;text-decoration:none;border-radius:999px">Create your account</a></td></tr></table>
</td></tr>
<tr><td style="padding-top:16px;font:400 15px/1.5 ${font};color:#3B4257">Already have an account? <a href="${e(logIn)}" style="color:#0C1226;font-weight:600;text-decoration:underline">Log in</a> with the same email.</td></tr>
</table></td></tr>
<tr><td style="padding:20px 8px 0 8px;font:400 13px/1.5 ${font};color:#5D6479">You got this because ${e(v.academy)} added ${e(v.email)} to its learner list. If you did not expect it, you can ignore this email. Nothing happens until you create an account.</td></tr>
</table></td></tr></table>
</body></html>`

  return {
    subject: `You have access to ${v.course}`.replace(/[\r\n]+/g, ' ').slice(0, 200),
    text: [
      hi, news,
      steps.map((t, i) => `${i + 1}. ${t}`).join('\n'),
      `Create your account: ${signUp}`,
      `Already have an account? Log in with the same email: ${logIn}`,
      `You got this because ${v.academy} added ${v.email} to its learner list. If you did not expect it, you can ignore this email.`,
    ].join('\n\n'),
    html,
  }
}
