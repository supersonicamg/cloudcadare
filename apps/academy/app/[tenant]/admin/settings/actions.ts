'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isEnabled } from '@educore/features'
import { ActionDenied, MfaRequired, requireActionAccess } from '@/lib/dal'
import type { KeepState } from '@/lib/use-keep-form'

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? { ...(v as Json) } : {})

export async function saveSettings(_s: KeepState, form: FormData): Promise<KeepState> {
  const months = z.coerce.number().int().min(1).max(60).safeParse(form.get('replay_months'))
  if (!months.success) return { error: 'Give a number of months from 1 to 60.' }
  try {
    const a = await requireActionAccess({ permission: 'tenant.settings.manage' })
    const tid = a.bundle.tenant.id
    const { data: cur, error: readError } = await a.db.from('tenant_settings').select('auth, learning, commerce').eq('tenant_id', tid).maybeSingle()
    if (readError || !cur) return { error: 'Could not read your settings. Try again.' }

    // Change only the keys on this screen; everything else in these columns is kept.
    const auth = obj(cur.auth)
    const learning = obj(cur.learning)
    const commerce = obj(cur.commerce)
    auth.open_signup = form.get('open_signup') === 'on'
    if (form.get('email_code') === 'on') delete learning.email_code
    else learning.email_code = 'off'
    learning.replay_months = months.data
    if (isEnabled(a.bundle.features, 'commerce.checkout')) {
      if (form.get('online_payments') === 'on') delete commerce.online_payments
      else commerce.online_payments = 'off'
    }

    const { error, count } = await a.db.from('tenant_settings')
      .update({ auth: auth as never, learning: learning as never, commerce: commerce as never }, { count: 'exact' }).eq('tenant_id', tid)
    if (error || !count) return { error: 'Could not save. Try again.' }
    revalidatePath('/admin/settings')
    return { saved: true, message: 'Saved. It applies from now on.' }
  } catch (e) {
    if (e instanceof MfaRequired) return { error: 'This needs the two-step check first. Open My account, enter your code, then try again.' }
    return { error: e instanceof ActionDenied ? 'You do not have permission to do that.' : 'Something went wrong. Try again.' }
  }
}
