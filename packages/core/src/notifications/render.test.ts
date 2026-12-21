import { describe, expect, it } from 'vitest'
import { codeEmail, inviteEmail, inviteFacts, renderTemplate, safeDisplayName, textToHtml } from './render'

describe('renderTemplate', () => {
  it('fills known variables and blanks unknown ones', () => {
    expect(renderTemplate('Hi {{member.name}}, order {{ order.no }} {{nope}}!', { 'member.name': 'Asha', 'order.no': 'ORD-1' })).toBe('Hi Asha, order ORD-1 !')
  })
  it('does not interpret values as templates', () => {
    expect(renderTemplate('{{a}}', { a: '{{b}}', b: 'x' })).toBe('{{b}}')
  })
})

describe('textToHtml', () => {
  it('escapes markup, keeps paragraphs and links', () => {
    const html = textToHtml('Hi <b>x</b>\n\nOpen https://a.test/p?q=1&r=2')
    expect(html).toContain('<p>Hi &lt;b&gt;x&lt;/b&gt;</p>')
    expect(html).toContain('<a href="https://a.test/p?q=1&amp;r=2">')
    expect(html).not.toContain('<b>')
  })
})

describe('safeDisplayName', () => {
  it('removes header-breaking characters', () => {
    expect(safeDisplayName('Cloud "Cadre" <x@y>\r\nBcc: z')).toBe('Cloud Cadre x@yBcc: z')
    expect(safeDisplayName('   ')).toBe('Academy')
  })
})

describe('inviteEmail', () => {
  const base = { academy: 'CloudCadre', course: 'CEAP', name: 'Asha Rao', email: 'asha+1@x.test', origin: 'https://a.test' }
  it('links to sign-up with the address filled in', () => {
    const m = inviteEmail(base)
    expect(m.subject).toBe("You're in, Asha. Your access to CEAP is ready")
    expect(m.html).toContain("You're in, Asha.")
    expect(m.text).toContain('https://a.test/signup?email=asha%2B1%40x.test')
    expect(m.html).toContain('href="https://a.test/signup?email=asha%2B1%40x.test"')
  })
  it('uses the personal link when there is one, with no sign-up code step', () => {
    const m = inviteEmail({ ...base, joinUrl: 'https://a.test/join/abc' })
    expect(m.html).toContain('href="https://a.test/join/abc"')
    expect(m.text).toContain('Choose your password: https://a.test/join/abc')
    expect(m.text).not.toContain('6-digit')
  })
  it('speaks as the organisation, never as one person', () => {
    const m = inviteEmail(base)
    expect(m.text).toContain('We have given you access to CEAP.')
    expect(m.text).not.toMatch(/\bI\b/)
  })
  it('shows the address, the steps and one button, and still reads as plain text', () => {
    const m = inviteEmail(base)
    expect(m.html.match(/Create your account<\/a>/g)).toHaveLength(1)
    expect(m.html).toContain('asha+1@x.test')
    expect(m.text).toContain('1. Create your account')
    expect(m.text).toContain('Log in with the same email: https://a.test/login')
  })
  it('works without a name', () => {
    const m = inviteEmail({ ...base, name: null })
    expect(m.subject).toBe("You're in. Your access to CEAP is ready")
    expect(m.text.startsWith("You're in.")).toBe(true)
  })
  it('escapes names and course titles in the HTML', () => {
    const m = inviteEmail({ ...base, name: '<img>', course: 'A <b> course' })
    expect(m.html).not.toContain('<img>')
    expect(m.html).not.toContain('<b>')
  })
})

describe('inviteFacts', () => {
  it('says no end date when there is none, and a date when there is', () => {
    expect(inviteFacts({}).map((f) => f.title)).toEqual(['Nothing to pay', 'No end date'])
    expect(inviteFacts({ expiresAt: '2027-07-31T18:29:59Z' })[1]!.title).toBe('Access until 31 Jul 2027')
  })
  it('adds delivery and lesson count only when known', () => {
    const t = inviteFacts({ delivery: 'live', lessons: 21 }).map((f) => f.title)
    expect(t).toEqual(['Nothing to pay', 'No end date', 'Live classes', '21 lessons'])
    expect(inviteFacts({ delivery: 'unknown', lessons: 0 })).toHaveLength(2)
  })
})

describe('codeEmail', () => {
  it('carries the code in text, html and subject, and escapes the academy name', () => {
    const m = codeEmail({ academy: 'Cloud <b>Cadre', name: 'Asha Rao', code: '483920', purpose: 'confirm' })
    expect(m.subject).toBe('Your Cloud <b>Cadre code: 483920')
    expect(m.text).toContain('Hi Asha,')
    expect(m.text).toContain('483920')
    expect(m.html).toContain('>483920</div>')
    expect(m.html).toContain('Cloud &lt;b&gt;Cadre')
    expect(m.html).not.toContain('<b>Cadre')
  })
  it('says what the code is for', () => {
    expect(codeEmail({ academy: 'A', name: null, code: '111111', purpose: 'reset' }).text).toContain('set a new password')
    expect(codeEmail({ academy: 'A', name: null, code: '111111', purpose: 'confirm' }).text).toContain('Hi there,')
  })
})
