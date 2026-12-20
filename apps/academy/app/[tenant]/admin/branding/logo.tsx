'use client'

import { useActionState, useState } from 'react'
import { Card, Msg } from '../_components/ui'
import { ConfirmButton } from '../_components/confirm'
import { removeLogo, uploadLogo, type BrandingState } from './actions'

export function LogoCard({ url, name }: { url: string | null; name: string }) {
  const [s, action, pending] = useActionState<BrandingState, FormData>(uploadLogo, {})
  const [tooBig, setTooBig] = useState(false)
  return (
    <Card title="Logo" lead="It replaces your name at the top of the website. Use a wide picture with a clear or white background.">
      <div className="stack">
        <div className="logo-now">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt={`${name} logo`} /> : <span className="small">No logo of your own yet. The website shows your academy name.</span>}
        </div>
        <form action={action} className="form">
          <div className="fld">
            <label htmlFor="logo-file">{url ? 'Choose a new picture' : 'Choose a picture'} <span className="hint">PNG, JPG or WebP, under 800 KB</span></label>
            <input id="logo-file" name="logo" type="file" accept="image/png,image/jpeg,image/webp" required className="file"
              onChange={(e) => setTooBig((e.target.files?.[0]?.size ?? 0) > 800 * 1024)} />
          </div>
          {tooBig && <Msg tone="bad">That picture is over 800 KB. Choose a smaller one.</Msg>}
          {s.error && <Msg tone="bad">{s.error}</Msg>}
          {s.saved && <Msg tone="ok">Saved. Your website updates within a moment.</Msg>}
          <div><button className="btn btn-line sm" disabled={pending || tooBig} aria-busy={pending}>{pending ? 'Uploading…' : 'Upload logo'}</button></div>
        </form>
        {url && <div><ConfirmButton action={removeLogo} label="Remove logo" yes="Yes, remove" question="Show your academy name instead?" /></div>}
      </div>
    </Card>
  )
}
