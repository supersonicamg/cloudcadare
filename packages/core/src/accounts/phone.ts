/** Stored as +<country><number>. A bare 10-digit mobile number is read as Indian (+91). */
export function normaliseWhatsapp(raw: string): string | null {
  let n = raw.replace(/[\s().-]/g, '')
  if (n.startsWith('00')) n = `+${n.slice(2)}`
  else if (/^0?[6-9]\d{9}$/.test(n)) n = `+91${n.slice(-10)}`
  else if (/^91[6-9]\d{9}$/.test(n)) n = `+${n}`
  if (n.startsWith('+91') && !/^\+91[6-9]\d{9}$/.test(n)) return null
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null
}
