// The line WhatsApp opens with. Staff can change it before sending; it is written as one person, not as a company.
export function nudge(name: string, daysAway: number | null): string {
  const first = name.split(/\s+/)[0]
  if (daysAway !== null && daysAway >= 7) return `Hi ${first}, I noticed you have not studied for ${daysAway} days. Is anything stopping you? Reply here and I will help.`
  return `Hi ${first}, `
}
