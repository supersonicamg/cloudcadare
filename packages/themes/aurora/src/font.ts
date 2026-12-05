import { Figtree, Hanken_Grotesk } from 'next/font/google'

// Marketing pages (plan/15 §6, version 13): one family, Figtree, 400 for text, 600 for names and 700 for headings and big numbers.
export const figtree = Figtree({ subsets: ['latin'], weight: ['400', '600', '700'], display: 'swap', variable: '--font-figtree' })

// Pages that have not moved to version 13 yet (catalog, course, sign-in) keep Hanken Grotesk, weights 400 and 600.
export const hanken = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '600'], display: 'swap', variable: '--font-hanken' })
