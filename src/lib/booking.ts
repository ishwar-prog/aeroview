// Outbound booking links. AEROVIEW does not sell tickets: it sends people to an airline or a comparison site
// with the route and date already filled in.
//
// Security: every URL is assembled from values that were validated first (3-letter airport codes, a real
// calendar date) and from fixed, hard-coded hosts. No text from an API or from the user is ever placed in
// a URL as-is, so nothing here can be turned into an open redirect or a javascript: link.

const IATA = /^[A-Z]{3}$/
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n: number) => String(n).padStart(2, '0')
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const todayISO = () => toISO(new Date())

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(new Date(y, m - 1, d + days))
}

export function isValidDate(iso: string): boolean {
  const m = ISO_DATE.exec(iso)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(y, mo - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d
}

// The flight's own date if it is still ahead of us, otherwise tomorrow (you can't book a flight that has left).
export function defaultTravelDate(scheduledIso: string | null): string {
  const tomorrow = addDays(todayISO(), 1)
  const scheduled = scheduledIso?.slice(0, 10)
  return scheduled && isValidDate(scheduled) && scheduled >= tomorrow ? scheduled : tomorrow
}

export interface BookingLink {
  id: 'google' | 'skyscanner' | 'kayak'
  label: string
  url: string
}

export function bookingLinks(from: string, to: string, date: string): BookingLink[] | null {
  if (!IATA.test(from) || !IATA.test(to) || from === to) return null
  if (!isValidDate(date) || date < todayISO()) return null
  const yymmdd = date.slice(2).replace(/-/g, '')
  return [
    {
      id: 'google',
      label: 'Google Flights',
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`flights from ${from} to ${to} on ${date}`)}`,
    },
    {
      id: 'skyscanner',
      label: 'Skyscanner',
      url: `https://www.skyscanner.net/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${yymmdd}/`,
    },
    { id: 'kayak', label: 'Kayak', url: `https://www.kayak.com/flights/${from}-${to}/${date}` },
  ]
}