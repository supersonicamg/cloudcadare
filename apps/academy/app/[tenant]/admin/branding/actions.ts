'use server'

import { updateTag } from 'next/cache'
import { z } from 'zod'
import { parseTokens } from '@educore/ui/tokens'
import { ActionDenied, requireActionAccess } from '@/lib/dal'

export type BrandingState = { error?: string; saved?: boolean }

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit colour like #0F5C56.')
const schema = z.object({
  display_name: z.string().trim().min(2, 'The name needs at least 2 characters.').max(80),
  tagline: z.string().trim().max(160).nullable(),
  primary: hex,
  accent: hex,
})

export async function saveBranding(_s: BrandingState, form: FormData): Promise<BrandingState> {
  const tagline = String(form.get('tagline') ?? '').trim()
  const parsed = schema.safeParse({
    display_name: form.get('display_name'), tagline: tagline || null, primary: form.get('primary'), accent: form.get('accent'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  try {
    const a = await requireActionAccess({ permission: 'tenant.branding.manage', feature: 'core.branding' })
    const { data: cur } = await a.db.from('tenant_branding').select('tokens').eq('tenant_id', a.bundle.tenant.id).single()
    const tokens = parseTokens(cur?.tokens)
    const next = { ...tokens, colors: { ...tokens.colors, primary: parsed.data.primary.toUpperCase(), accent: parsed.data.accent.toUpperCase() } }
    const { error, count } = await a.db.from('tenant_branding')
      .update({ display_name: parsed.data.display_name, tagline: parsed.data.tagline, tokens: next }, { count: 'exact' })
      .eq('tenant_id', a.bundle.tenant.id)
    if (error || !count) return { error: 'Could not save. Try again.' }
    updateTag(`tenant:${a.bundle.tenant.id}:branding`)
    return { saved: true }
  } catch (e) {
    return { error: e instanceof ActionDenied ? 'You do not have permission to do that.' : 'Something went wrong. Try again.' }
  }
}

const LOGO_MAX = 800 * 1024
/** The kind of picture, read from the file itself, not from its name. */
function imageType(b: Uint8Array): { ext: string; mime: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: 'png', mime: 'image/png' }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' }
  if (String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return { ext: 'webp', mime: 'image/webp' }
  return null
}

async function setLogo(path: string | null, file?: { bytes: Uint8Array; mime: string }): Promise<BrandingState> {
  try {
    const a = await requireActionAccess({ permission: 'tenant.branding.manage', feature: 'core.branding' })
    const tid = a.bundle.tenant.id
    const full = path ? `${tid}/branding/${path}` : null
    if (full && file) {
      const { error } = await a.db.storage.from('public-assets').upload(full, file.bytes, { contentType: file.mime, cacheControl: '31536000' })
      if (error) return { error: 'The picture could not be uploaded. Try again.' }
    }
    const { error, count } = await a.db.from('tenant_branding').update({ logo_path: full }, { count: 'exact' }).eq('tenant_id', tid)
    if (error || !count) return { error: 'Could not save. Try again.' }
    updateTag(`tenant:${tid}:branding`)
    return { saved: true }
  } catch (e) {
    return { error: e instanceof ActionDenied ? 'You do not have permission to do that.' : 'Something went wrong. Try again.' }
  }
}

export async function uploadLogo(_s: BrandingState, form: FormData): Promise<BrandingState> {
  const file = form.get('logo')
  if (!(file instanceof File) || !file.size) return { error: 'Choose a picture first.' }
  if (file.size > LOGO_MAX) return { error: 'The picture is too big. Use one under 800 KB.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = imageType(bytes)
  if (!type) return { error: 'Use a PNG, JPG or WebP picture.' }
  return setLogo(`${crypto.randomUUID()}.${type.ext}`, { bytes, mime: type.mime })
}

export async function removeLogo(_form: FormData): Promise<void> {
  const r = await setLogo(null)
  if (r.error) throw new Error(r.error)
}
