'use server'

import { requireActionAccess } from '@/lib/dal'
import { money } from '@/lib/money'
import type { AdminIcon } from './icons'
import { rights } from './sections'

export interface Hit { href: string; label: string; note: string; icon: AdminIcon; group: 'People' | 'Courses and topics' | 'Orders' }

const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v) ?? null

/** The search box: people, courses, topics and orders whose name holds what was typed. Reads with the person's own rights. */
export async function searchAdmin(raw: string): Promise<Hit[]> {
  // Characters that mean something in a PostgREST filter are dropped, not escaped.
  const q = String(raw ?? '').replace(/[%,()*\\"':]/g, ' ').trim().slice(0, 60)
  if (q.length < 2) return []
  const a = await requireActionAccess({ permission: 'member.view' })
  const r = rights(a)
  const like = `%${q}%`
  const [people, courses, lessons, orders, invited] = await Promise.all([
    r.people ? a.db.from('tenant_members').select('id, display_name, email, phone').neq('status', 'erased')
      .or(`display_name.ilike.${like},email.ilike.${like},phone.ilike.${like}`).limit(6) : null,
    r.teach ? a.db.from('courses').select('id, title').is('deleted_at', null).ilike('title', like).limit(4) : null,
    r.teach ? a.db.from('lessons').select('id, title, course_id, type, courses!inner(title, deleted_at)').is('deleted_at', null).is('courses.deleted_at', null).ilike('title', like).limit(6) : null,
    r.orders ? a.db.from('orders').select('id, order_no, total_minor, currency, tenant_members(display_name)').ilike('order_no', like).limit(5) : null,
    r.grant ? a.db.from('access_whitelist').select('id, email_norm, full_name').eq('status', 'waiting').or(`email_norm.ilike.${like},full_name.ilike.${like}`).limit(4) : null,
  ])
  return [
    ...(people?.data ?? []).map((m): Hit => ({
      href: `/admin/students?s=${m.id}`, label: m.display_name || String(m.email ?? 'Student'), note: [m.email, m.phone].filter(Boolean).join(' · '), icon: 'user', group: 'People',
    })),
    ...(invited?.data ?? []).filter((w) => !(people?.data ?? []).some((m) => String(m.email).toLowerCase() === String(w.email_norm))).map((w): Hit => ({
      href: `/admin/students?i=${w.id}`, label: w.full_name || String(w.email_norm), note: `Invited, not joined · ${String(w.email_norm)}`, icon: 'mail', group: 'People',
    })),
    ...(courses?.data ?? []).map((c): Hit => ({ href: `/admin/courses/${c.id}`, label: c.title, note: 'Course', icon: 'book', group: 'Courses and topics' })),
    ...(lessons?.data ?? []).map((l): Hit => ({
      href: l.type === 'quiz' ? `/admin/courses/${l.course_id}/quiz/${l.id}` : `/admin/courses/${l.course_id}/lessons/${l.id}`,
      label: l.title, note: `Topic in ${one(l.courses)?.title ?? 'a course'}`, icon: 'video', group: 'Courses and topics',
    })),
    ...(orders?.data ?? []).map((o): Hit => ({
      href: `/admin/orders/${o.id}`, label: o.order_no, note: `${one(o.tenant_members)?.display_name ?? 'Student'} · ${money(o.total_minor, o.currency)}`, icon: 'receipt', group: 'Orders',
    })),
  ]
}
