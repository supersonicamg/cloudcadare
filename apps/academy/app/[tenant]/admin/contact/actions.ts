'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'
import { normaliseWhatsapp } from '@educore/core/accounts'
import { ActionDenied, requireActionAccess } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

const schema = z.object({
  whatsapp: z.string().trim().max(20),
  phone: z.string().trim().max(24).regex(/^[+\d\s().-]*$/, 'The phone number has letters in it.'),
  email: z.union([z.literal(''), z.email('Enter a real email address.').max(254)]),
  address: z.string().trim().max(200),
})

export async function saveContact(_s: KeepState, form: FormData): Promise<KeepState> {
  const parsed = schema.safeParse({
    whatsapp: form.get('whatsapp') ?? '', phone: form.get('phone') ?? '', email: String(form.get('email') ?? '').trim(), address: form.get('address') ?? '',
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  const { whatsapp: typed, phone, email, address } = parsed.data
  const whatsapp = typed ? normaliseWhatsapp(typed) : ''
  if (whatsapp === null) return { error: 'For WhatsApp, enter a 10-digit mobile number, or start with + and the country code.' }
  try {
    const a = await requireActionAccess({ permission: 'tenant.branding.manage', feature: 'core.branding' })
    const tid = a.bundle.tenant.id
    const { data: cur } = await a.db.from('tenant_branding').select('contact').eq('tenant_id', tid).single()
    const next: Record<string, unknown> = { ...((cur?.contact as Record<string, unknown> | null) ?? {}), whatsapp, phone, email, address }
    // An empty field is removed, so the website hides it rather than showing a blank line.
    for (const k of ['whatsapp', 'phone', 'email', 'address']) if (!next[k]) delete next[k]
    const { error, count } = await a.db.from('tenant_branding').update({ contact: next as Record<string, string> }, { count: 'exact' }).eq('tenant_id', tid)
    if (error || !count) return { error: 'Could not save. Try again.' }
    updateTag(`tenant:${tid}:branding`)
    return { saved: true, message: 'Saved. Your website updates within a moment.' }
  } catch (e) {
    return { error: e instanceof ActionDenied ? 'You do not have permission to do that.' : 'Something went wrong. Try again.' }
  }
}
