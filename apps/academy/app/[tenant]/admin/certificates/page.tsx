import { requireAccess } from '@/lib/dal'
import { dateLong } from '@/lib/format'
import { Chip, Empty, Who } from '../_components/ui'
import { StudentsHeader } from '../_components/students-header'
import { ConfirmButton } from '../_components/confirm'
import { revokeCertificate } from './actions'

export const metadata = { title: 'Certificates' }

export default async function Certificates() {
  const a = await requireAccess({ permission: 'certificate.manage', feature: 'learning.certificates' }, '/admin/certificates')
  const { data } = await a.db.from('certificates').select('id, recipient_name, title, serial_no, verification_code, issued_at, revoked_at, revoke_reason')
    .order('issued_at', { ascending: false }).limit(200)
  return (
    <>
      <StudentsHeader a={a} current="/admin/certificates" />
      <p className="lead" style={{ marginBottom: 18 }}>Students get one automatically when they finish a course. You can switch this off in a course’s details.</p>
      <div className="pn">
        {data?.length ? (
          <div className="rows" style={{ '--cols': 'minmax(0,1.2fr) minmax(0,1.6fr) auto' } as React.CSSProperties}>
            {data.map((c) => (
              <div key={c.id} className="r">
                <Who name={c.recipient_name} sub={`Given ${dateLong(c.issued_at)}`} />
                <span className="t">
                  {c.title}
                  <span className="small break-all" style={{ display: 'block' }}>Number {c.serial_no} · check code {c.verification_code}</span>
                </span>
                <span className="end">
                  {c.revoked_at ? <Chip tone="warn">Cancelled{c.revoke_reason ? `: ${c.revoke_reason}` : ''}</Chip> : (
                    <ConfirmButton action={revokeCertificate.bind(null, c.id)} label="Cancel certificate" name={`Cancel certificate ${c.serial_no}`} yes="Yes, cancel it"
                      question={`Cancel ${c.recipient_name}’s certificate? Anyone checking it will see that it is not valid. This cannot be undone here.`}>
                      <input name="reason" aria-label={`Reason for cancelling ${c.serial_no}`} placeholder="Reason (shown on the check page)" maxLength={300} className="in-t sm" />
                    </ConfirmButton>
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : <Empty icon="cert" title="No certificates yet">They appear here when students finish a course.</Empty>}
      </div>
    </>
  )
}
