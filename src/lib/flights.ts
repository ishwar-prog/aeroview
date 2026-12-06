import { angleBetween, bearing, EARTH_KM, slerp, toLatLng, toXYZ, type V3 } from './geo'
import type { Filters, FlightStatus } from './types'

// DEMO DATA. This whole file is replaced by live provider data in Phase 3.
// Everything else (globe, filters, details panel) only depends on the SimFlight shape.

export interface Airport { iata: string; city: string; lat: number; lng: number }

export const airports: Airport[] = [
  { iata: 'BOM', city: 'Mumbai', lat: 19.0896, lng: 72.8656 },
  { iata: 'DEL', city: 'Delhi', lat: 28.5562, lng: 77.1 },
  { iata: 'DXB', city: 'Dubai', lat: 25.2532, lng: 55.3657 },
  { iata: 'DOH', city: 'Doha', lat: 25.2731, lng: 51.6081 },
  { iata: 'IST', city: 'Istanbul', lat: 41.2753, lng: 28.7519 },
  { iata: 'LHR', city: 'London', lat: 51.47, lng: -0.4543 },
  { iata: 'CDG', city: 'Paris', lat: 49.0097, lng: 2.5479 },
  { iata: 'FRA', city: 'Frankfurt', lat: 50.0379, lng: 8.5622 },
  { iata: 'JFK', city: 'New York', lat: 40.6413, lng: -73.7781 },
  { iata: 'LAX', city: 'Los Angeles', lat: 33.9416, lng: -118.4085 },
  { iata: 'SFO', city: 'San Francisco', lat: 37.6213, lng: -122.379 },
  { iata: 'GRU', city: 'Sao Paulo', lat: -23.4356, lng: -46.4731 },
  { iata: 'JNB', city: 'Johannesburg', lat: -26.1392, lng: 28.246 },
  { iata: 'SIN', city: 'Singapore', lat: 1.3644, lng: 103.9915 },
  { iata: 'HKG', city: 'Hong Kong', lat: 22.308, lng: 113.9185 },
  { iata: 'HND', city: 'Tokyo', lat: 35.5494, lng: 139.7798 },
  { iata: 'SYD', city: 'Sydney', lat: -33.9399, lng: 151.1753 },
]

export const airlines = [
  { code: 'AI', name: 'Air India' }, { code: '6E', name: 'IndiGo' }, { code: 'EK', name: 'Emirates' },
  { code: 'QR', name: 'Qatar Airways' }, { code: 'SQ', name: 'Singapore Airlines' }, { code: 'NH', name: 'ANA' },
  { code: 'JL', name: 'Japan Airlines' }, { code: 'BA', name: 'British Airways' }, { code: 'LH', name: 'Lufthansa' },
  { code: 'AF', name: 'Air France' }, { code: 'QF', name: 'Qantas' }, { code: 'DL', name: 'Delta' },
  { code: 'UA', name: 'United' },
]

export const statusColor: Record<FlightStatus, string> = {
  airborne: '#ffb020',
  delayed: '#ff6b4a',
  scheduled: '#5bd6ff',
  landed: '#7ee787',
  cancelled: '#8892a6',
}

// Real flights take hours; in the demo they are sped up so you can watch them move.
export const SIM_SPEED = 300

export interface SimFlight {
  id: string
  callsign: string
  airline: string
  airlineName: string
  from: Airport
  to: Airport
  status: FlightStatus
  a: V3
  b: V3
  angle: number
  hours: number
  durationMs: number
  phase: number
}

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const airport = (iata: string) => airports.find((a) => a.iata === iata)!

function build(id: string, callsign: string, code: string, from: Airport, to: Airport, status: FlightStatus, phase: number): SimFlight {
  const a = toXYZ(from.lat, from.lng)
  const b = toXYZ(to.lat, to.lng)
  const angle = angleBetween(a, b)
  const hours = (angle * EARTH_KM) / 850
  return {
    id, callsign, airline: code, airlineName: airlines.find((x) => x.code === code)!.name,
    from, to, status, a, b, angle, hours, durationMs: (hours * 3_600_000) / SIM_SPEED, phase,
  }
}

export function createFlights(count = 180): SimFlight[] {
  const rand = rng(42)
  const fixed: [string, string, string, string, number][] = [
    ['AI306', 'AI', 'BOM', 'HND', 0.2], ['NH830', 'NH', 'BOM', 'HND', 0.5], ['JL740', 'JL', 'BOM', 'HND', 0.75],
    ['AI101', 'AI', 'DEL', 'JFK', 0.4], ['EK501', 'EK', 'DXB', 'LHR', 0.3],
  ]
  const out = fixed.map(([cs, code, f, t, ph], i) => build(`fx${i}`, cs, code, airport(f), airport(t), 'airborne', ph))
  for (let i = 0; i < count; i++) {
    const from = airports[Math.floor(rand() * airports.length)]
    let to = airports[Math.floor(rand() * airports.length)]
    if (to === from) to = airports[(airports.indexOf(from) + 1) % airports.length]
    const code = airlines[Math.floor(rand() * airlines.length)].code
    const r = rand()
    const status: FlightStatus = r < 0.72 ? 'airborne' : r < 0.82 ? 'delayed' : r < 0.9 ? 'scheduled' : r < 0.97 ? 'landed' : 'cancelled'
    out.push(build(`f${i}`, `${code}${100 + Math.floor(rand() * 900)}`, code, from, to, status, rand()))
  }
  return out
}

export function progress(f: SimFlight, now: number) {
  if (f.status === 'scheduled' || f.status === 'cancelled') return 0
  if (f.status === 'landed') return 1
  return (now / f.durationMs + f.phase) % 1
}

// Position on the great circle, lifted above the surface along the way (unit radius).
export function pointAt(f: SimFlight, t: number): V3 {
  const p = slerp(f.a, f.b, t)
  const lift = 1.01 + 0.12 * Math.sin(Math.PI * t) * (f.angle / Math.PI)
  return [p[0] * lift, p[1] * lift, p[2] * lift]
}

export function telemetry(f: SimFlight, now: number) {
  const t = progress(f, now)
  const { lat, lng } = toLatLng(pointAt(f, t))
  const dt = t >= 0.996 ? -0.004 : 0.004
  const n = toLatLng(pointAt(f, t + dt))
  const heading = dt > 0 ? bearing(lat, lng, n.lat, n.lng) : bearing(n.lat, n.lng, lat, lng)
  const cruise = f.status === 'airborne' || f.status === 'delayed' ? Math.min(1, Math.sin(Math.PI * t) * 5) : 0
  return {
    t, lat, lng, heading,
    altitudeFt: Math.round(cruise * 38000),
    speedKts: Math.round(cruise * 470),
    etaMin: Math.round((1 - t) * f.hours * 60),
  }
}

const norm = (s: string) => s.trim().toLowerCase()
const place = (a: Airport, q: string) => !q || a.city.toLowerCase().includes(q) || a.iata.toLowerCase().includes(q)

export function filterFlights(flights: SimFlight[], f: Filters): SimFlight[] {
  const from = norm(f.from)
  const to = norm(f.to)
  const q = norm(f.query)
  return flights.filter(
    (x) =>
      place(x.from, from) &&
      place(x.to, to) &&
      (!q || x.callsign.toLowerCase().includes(q)) &&
      (f.status === 'all' || x.status === f.status) &&
      (f.airline === 'all' || x.airline === f.airline),
  )
}