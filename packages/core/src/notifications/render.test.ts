import { describe, expect, it } from 'vitest'
import { inviteEmail, renderTemplate, safeDisplayName, textToHtml } from './render'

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
    expect(m.subject).toBe('You have access to CEAP')
    expect(m.text).toContain('Hi Asha,')
    expect(m.text).toContain('https://a.test/signup?email=asha%2B1%40x.test')
    expect(m.html).toContain('href="https://a.test/signup?email=asha%2B1%40x.test"')
  })
  it('shows the address, the steps and one button, and still reads as plain text', () => {
    const m = inviteEmail(base)
    expect(m.html.match(/Create your account<\/a>/g)).toHaveLength(1)
    expect(m.html).toContain('asha+1@x.test')
    expect(m.text).toContain('1. Create your account with this email address: asha+1@x.test')
    expect(m.text).toContain('Log in with the same email: https://a.test/login')
  })
  it('says "Hi there," when there is no name', () => {
    expect(inviteEmail({ ...base, name: null }).text).toContain('Hi there,')
  })
  it('escapes names and course titles in the HTML', () => {
    const m = inviteEmail({ ...base, name: '<img>', course: 'A <b> course' })
    expect(m.html).not.toContain('<img>')
    expect(m.html).not.toContain('<b>')
  })
})
