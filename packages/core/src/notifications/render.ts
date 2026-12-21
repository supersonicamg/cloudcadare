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

const DELIVERY: Record<string, { icon: string; title: string; sub: string }> = {
  live: { icon: 'video', title: 'Live classes', sub: 'Join online with your batch' },
  cohort: { icon: 'video', title: 'Live with a batch', sub: 'You learn alongside others' },
  hybrid: { icon: 'video', title: 'Live and self-paced', sub: 'Classes plus lessons to study' },
  self_paced: { icon: 'play', title: 'Self-paced', sub: 'Learn when it suits you' },
  offline: { icon: 'pin', title: 'In person', sub: 'You attend at the venue' },
}

/** The small facts card in the invite. Only what is true for this course: nothing is invented. */
export function inviteFacts(v: { expiresAt?: string | null; delivery?: string | null; lessons?: number | null }) {
  const facts = [{ icon: 'wallet', title: 'Nothing to pay', sub: 'Your seat is covered' }]
  const end = v.expiresAt ? new Date(v.expiresAt) : null
  facts.push(end && !Number.isNaN(end.getTime())
    ? { icon: 'calendar', title: `Access until ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`, sub: 'Then your access ends' }
    : { icon: 'infinity', title: 'No end date', sub: 'Your access does not expire' })
  const mode = v.delivery ? DELIVERY[v.delivery] : undefined
  if (mode) facts.push(mode)
  if (v.lessons && v.lessons > 0) facts.push({ icon: 'list', title: `${v.lessons} ${v.lessons === 1 ? 'lesson' : 'lessons'}`, sub: 'Waiting in your course' })
  return facts
}

/**
 * The email someone gets when staff add them to the learner list: sign up with this address and the course opens.
 * Design: plan/mockups/email-v20.html, variant A (the pass). Written as "we": it comes from the organisation.
 * Mail clients ignore most CSS, so it is tables with inline styles, system fonts after Figtree, and PNG icons hosted
 * under /cloudcadre/brand/ (mail clients do not draw SVG). Phones get one column from the small <style> block.
 */
export function inviteEmail(v: {
  academy: string; course: string; name: string | null; email: string; origin: string
  joinUrl?: string
  expiresAt?: string | null; delivery?: string | null; lessons?: number | null
}) {
  // A personal link joins them in one step; without one they sign up with the same address.
  const signUp = v.joinUrl ?? `${v.origin}/signup?email=${encodeURIComponent(v.email)}`
  const logIn = `${v.origin}/login`
  const first = v.name?.trim().split(/\s+/)[0] || ''
  const heading = first ? `You're in, ${first}.` : "You're in."
  const lead = `We have given you access to ${v.course}.`
  const facts = inviteFacts(v)
  const personal = Boolean(v.joinUrl)
  const steps = personal
    ? [{ icon: 'mail', label: 'Choose a password', who: 'You', you: true }, { icon: 'book', label: 'Your course opens', who: 'Automatic', you: false }]
    : [
        { icon: 'mail', label: 'Create your account', who: 'You', you: true },
        { icon: 'shield', label: 'Enter the 6-digit code', who: 'You', you: true },
        { icon: 'book', label: 'Your course opens', who: 'Automatic', you: false },
      ]
  const preheader = `There is nothing to pay. ${personal ? 'Choose a password and your course opens.' : 'Sign up with this email and your course opens.'}`
  const boxTitle = personal ? 'Your account email' : 'Sign up with exactly this email'
  const boxNote = personal ? 'The button is yours alone and works for 14 days. Please do not forward this email.' : 'Your access is matched to this address. Another address will not open the course.'
  const action = personal ? 'Choose your password' : 'Create your account'
  const why = `You got this because ${v.academy} added ${v.email} to its learner list. If you did not expect it, you can ignore this email. Nothing happens until you create an account.`

  const e = escapeHtml
  const font = "Figtree,'Segoe UI',Helvetica,Arial,sans-serif"
  const img = (name: string, size: number) => `<img src="${e(`${v.origin}/cloudcadre/brand/email/${name}.png`)}" width="${size}" height="${size}" alt="" style="display:block;border:0;border-radius:50%">`
  const factCell = (f: (typeof facts)[number]) => `<td class="col" width="50%" valign="top" style="padding:0 8px 16px 0">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="42" valign="top" style="padding-right:12px">${img(f.icon, 42)}</td>
<td valign="middle" style="font:600 15px/1.35 ${font};color:#0C1226">${e(f.title)}<br><span style="font:400 13px/1.35 ${font};color:#5D6479">${e(f.sub)}</span></td>
</tr></table></td>`
  const rows: string[] = []
  for (let i = 0; i < facts.length; i += 2) rows.push(`<tr>${factCell(facts[i]!)}${facts[i + 1] ? factCell(facts[i + 1]!) : '<td class="col" width="50%"></td>'}</tr>`)
  const stepCell = (s: (typeof steps)[number]) => `<td width="${100 / steps.length}%" valign="top" align="center" style="padding:0 4px;font:600 14px/1.35 ${font};color:#0C1226">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td>${img(s.icon, 48)}</td></tr></table>
<div style="padding-top:8px">${e(s.label)}</div>
<div style="padding-top:6px"><span style="display:inline-block;border-radius:999px;padding:3px 10px;font:600 13px/1.3 ${font};background:${s.you ? '#FFF0D6' : '#E6F8EE'};color:${s.you ? '#8A5200' : '#0B6B3A'}">${s.who}</span></div></td>`

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(`You have access to ${v.course}`)}</title>
<style>@media (max-width:480px){.col{display:block!important;width:100%!important;padding-right:0!important}.h1{font-size:28px!important}.pad{padding-left:16px!important;padding-right:16px!important}}</style></head>
<body style="margin:0;padding:0;background:#F4F6FA">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F4F6FA">${e(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6FA"><tr><td align="center" style="padding:16px 8px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td class="pad" style="background:#0C1226;border-radius:20px 20px 0 0;padding:28px 28px 34px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="40" style="padding-right:12px"><img src="${e(`${v.origin}/cloudcadre/brand/icon-192.png`)}" width="40" height="40" alt="" style="display:block;border:1px solid #2A3552;border-radius:10px"></td>
<td style="font:600 16px/1.3 ${font};color:#ffffff">${e(v.academy)}</td></tr></table>
<div class="h1" style="font:700 36px/1.15 ${font};color:#ffffff;padding-top:26px">${e(heading)}</div>
<div style="font:400 17px/1.5 ${font};color:#B9C3DA;padding-top:10px">${e(lead)}</div>
</td></tr>
<tr><td style="padding:16px 0 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #DFE3EC;border-radius:20px"><tr><td class="pad" style="padding:22px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join('')}</table>
<div style="border-top:2px dashed #DFE3EC;margin:6px 0 20px"></div>
<div style="font:600 15px/1.4 ${font};color:#0C1226;padding-bottom:8px">${boxTitle}</div>
<div style="border:2px dashed #0057FB;border-radius:14px;padding:14px 16px;text-align:center;font:700 18px/1.4 ${font};color:#0C1226;word-break:break-all">${e(v.email)}</div>
<div style="font:400 13px/1.5 ${font};color:#5D6479;padding-top:8px">${boxNote}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>${steps.map(stepCell).join('')}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px"><tr><td align="center" bgcolor="#0057FB" style="border-radius:999px"><a href="${e(signUp)}" style="display:block;padding:18px 28px;font:600 17px/1 ${font};color:#ffffff;text-decoration:none;border-radius:999px">${action}</a></td></tr></table>
<div style="text-align:center;padding-top:16px;font:400 15px/1.5 ${font};color:#3B4257">Already have an account? <a href="${e(logIn)}" style="color:#0C1226;font-weight:600;text-decoration:underline">Log in</a> with the same email.</div>
</td></tr></table></td></tr>
<tr><td style="padding:20px 24px 0 24px;font:400 13px/1.5 ${font};color:#5D6479">${e(why)}</td></tr>
</table></td></tr></table>
</body></html>`

  return {
    subject: `${heading.replace(/\.$/, '')}. Your access to ${v.course} is ready`.replace(/[\r\n]+/g, ' ').slice(0, 200),
    text: [
      heading, lead, 'There is nothing to pay.',
      `${boxTitle}: ${v.email}\n${boxNote}`,
      steps.map((s, i) => `${i + 1}. ${s.label}`).join('\n'),
      `${action}: ${signUp}`,
      `Already have an account? Log in with the same email: ${logIn}`,
      why,
    ].join('\n\n'),
    html,
  }
}

/**
 * The mail that carries a 6-digit code (email confirmation, password reset). Text and HTML both: a plain-text-only mail
 * with a bare number in the subject is what spam filters distrust most. No images (blocked by default, and each one is
 * another thing a filter can dislike); tables and inline styles because mail clients ignore most CSS.
 */
export function codeEmail(v: { academy: string; name: string | null; code: string; purpose: 'confirm' | 'reset' }) {
  const first = v.name?.trim().split(/\s+/)[0] || 'there'
  const reset = v.purpose === 'reset'
  const subject = `Your ${v.academy} ${reset ? 'password code' : 'code'}: ${v.code}`.replace(/[\r\n]+/g, ' ').slice(0, 200)
  const lead = reset ? 'Use this code to set a new password.' : 'Use this code to confirm your email.'
  const ignore = reset
    ? 'If you did not ask for this, ignore this email: your password has not changed.'
    : 'If you did not create an account, ignore this email.'
  const text = `Hi ${first},\n\n${lead}\n\nYour ${v.academy} code is ${v.code}\n\nIt works for 10 minutes. Never share it with anyone.\n${ignore}\n\n${v.academy}`
  const e = escapeHtml
  const font = "Figtree,'Segoe UI',Helvetica,Arial,sans-serif"
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F6FA">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F4F6FA">${e(`Your code is ${v.code}. It works for 10 minutes.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F6FA"><tr><td align="center" style="padding:16px 8px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px">
<tr><td style="background:#0C1226;border-radius:20px 20px 0 0;padding:22px 24px;font:600 16px/1.3 ${font};color:#ffffff">${e(v.academy)}</td></tr>
<tr><td style="background:#ffffff;border:1px solid #DFE3EC;border-top:0;border-radius:0 0 20px 20px;padding:28px 24px">
<div style="font:600 18px/1.4 ${font};color:#0C1226">Hi ${e(first)},</div>
<div style="font:400 16px/1.5 ${font};color:#3B4257;padding-top:6px">${e(lead)}</div>
<div style="margin-top:20px;border:2px dashed #0057FB;border-radius:14px;padding:16px;text-align:center;font:700 36px/1.2 'Courier New',Courier,monospace;letter-spacing:8px;color:#0C1226">${e(v.code)}</div>
<div style="font:400 14px/1.5 ${font};color:#5D6479;padding-top:16px">It works for 10 minutes. Never share it with anyone.</div>
<div style="font:400 14px/1.5 ${font};color:#5D6479;padding-top:8px">${e(ignore)}</div>
</td></tr></table></td></tr></table>
</body></html>`
  return { subject, text, html }
}
