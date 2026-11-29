import Link from 'next/link'
import type { ComponentProps } from 'react'
import type { BrandInfo } from '@educore/ui/theme'
import { Logo, LogoLockup, Sprite, Wordmark } from '@educore/ui/marks'

/** Internal paths use the router; everything else is a plain link. */
export function A({ href, ...rest }: Omit<ComponentProps<'a'>, 'href'> & { href: string }) {
  return href.startsWith('/') ? <Link href={href} {...rest} /> : <a href={href} {...rest} />
}

export const Arrow = () => <span className="ar" aria-hidden="true">→</span>

export function WhatsAppIcon() {
  return <svg className="wa" viewBox="0 0 24 24" aria-hidden="true"><use href="#lg-whatsapp" /></svg>
}

/**
 * wa.me link from the academy's WhatsApp number, or null when it has none (every WhatsApp control then disappears).
 * The number is never invented: it comes only from the academy's contact settings.
 */
export function waLink(brand: BrandInfo, message = 'Hi, I have a question about your courses.'): string | null {
  const digits = (brand.contact?.whatsapp ?? '').replace(/\D/g, '')
  if (digits.length < 8) return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export function Stars({ n }: { n: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <svg key={i} className={i > n ? 'off' : undefined} aria-hidden="true"><use href="#star" /></svg>)}
    </span>
  )
}

/** Mark and typed name in the bars; `full` shows the whole logo artwork (dark surfaces only). An uploaded logo replaces both. */
export function Brand({ brand, href, full }: { brand: BrandInfo; href?: string; full?: boolean }) {
  const name = `FinOps Trainings by ${brand.name}`
  return (
    <Link className="brand" href={href ?? '/'} aria-label={href ? `${name}: your dashboard` : `${name} home`}>
      {brand.logoUrl
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="brand-img" src={brand.logoUrl} alt={brand.name} />
        : full
          ? <LogoLockup academy={brand.name} className="brand-full" />
          : <><svg className="logo" viewBox="0 0 384 298" aria-hidden="true"><use href="#logo" /></svg><Wordmark academy={brand.name} /></>}
    </Link>
  )
}

export { Logo, Sprite }
