import type { CSSProperties, ReactNode } from 'react'
import type { LogoKey, TopicKey } from '@educore/ui/theme'

// The tools and steps of the program (plan/15 §10.4, §11). Platforms use the shared logo sprite (packages/ui/src/sprite.ts);
// things without a logo get a drawn line icon (1.8 stroke, follows the text colour). Tints are for the tools row only.
interface Topic { name: string; logo?: LogoKey; icon?: ReactNode; ink: string; tint: string }

const BLUE = '#0057FB'
const SKY = '#E5EDFF'

export const TOPICS: Record<TopicKey, Topic> = {
  aws: { name: 'AWS', logo: 'aws', ink: '#FF9900', tint: '#FFF1DB' },
  azure: { name: 'Azure', logo: 'azure', ink: '#0078D4', tint: '#E3F0FB' },
  gcp: { name: 'Google Cloud', logo: 'gcp', ink: '#1E8E3E', tint: '#E4F3E8' },
  finops: { name: 'FinOps', ink: BLUE, tint: SKY, icon: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /><path d="M14 4l3 3 4-4" /></> },
  terraform: { name: 'Terraform', logo: 'terraform', ink: '#7B42BC', tint: '#F0E8FA' },
  docker: { name: 'Docker', logo: 'docker', ink: '#1D8FE0', tint: '#E1F1FC' },
  kubernetes: { name: 'Kubernetes', logo: 'kubernetes', ink: '#326CE5', tint: '#E7EEFC' },
  cicd: { name: 'CI/CD', logo: 'github', ink: '#E5484D', tint: '#FDE9EA' },
  capstone: { name: 'Capstone', ink: BLUE, tint: SKY, icon: <><path d="M3 21h18M5 21V9l7-5 7 5v12" /><path d="M9 21v-6h6v6" /></> },
  panel: { name: 'Panel', ink: BLUE, tint: SKY, icon: <><circle cx="12" cy="7" r="3" /><circle cx="5" cy="10" r="2.2" /><circle cx="19" cy="10" r="2.2" /><path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6M1.5 18c0-2 1.6-3.6 3.5-3.6M22.5 18c0-2-1.6-3.6-3.5-3.6" /></> },
  interview: { name: 'Interview', ink: BLUE, tint: SKY, icon: <><path d="M4 5h16v10H9l-5 4z" /><path d="M8 9h8M8 12h5" /></> },
  cv: { name: 'CV', ink: BLUE, tint: SKY, icon: <><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h7M9 16h7" /></> },
}

export const topicName = (k: TopicKey) => TOPICS[k].name

/** A tool's logo or a drawn icon. Decorative: the name is always printed beside it. */
export function TopicIcon({ topic, size = 26 }: { topic: TopicKey; size?: number }) {
  const t = TOPICS[topic]
  if (t.logo) return <svg className="tic" viewBox="0 0 128 128" width={size} height={size} aria-hidden="true"><use href={`#lg-${t.logo}`} /></svg>
  return (
    <svg className="tic" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
  )
}

/** Tile colours of one topic, as CSS variables for the tools row and the timeline. */
export const topicVars = (k: TopicKey) => ({ '--c': TOPICS[k].ink, '--t': TOPICS[k].tint }) as CSSProperties
