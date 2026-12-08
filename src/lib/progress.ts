import type { LiveAircraft } from './live'

// How far along its route a live aircraft is, and when it should land.
// Everything here is estimated from position and ground speed; the airline's own ETA is shown separately.

const EARTH_KM = 6371
const D2R = Math.PI / 180

interface Point {
  lat: number
  lng: number
}

export function distanceKm(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * D2R
  const dLng = (b.lng - a.lng) * D2R
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

export type FlightPhase = 'Climbing' | 'Cruising' | 'Descending' | 'Level'

export function flightPhase(altM: number, vrMs: number): FlightPhase {
  if (vrMs > 2.5) return 'Climbing' // about +500 ft/min
  if (vrMs < -2.5) return 'Descending'
  return altM > 6000 ? 'Cruising' : 'Level'
}

export interface FlightProgress {
  pct: number
  flownKm: number
  remainingKm: number
  totalKm: number
  etaMin: number | null
}

export function flightProgress(a: LiveAircraft, pos: Point, from: Point, to: Point): FlightProgress | null {
  const totalKm = distanceKm(from, to)
  const flownKm = distanceKm(from, pos)
  const remainingKm = distanceKm(pos, to)
  // If the aircraft is nowhere near the line between these airports, the schedule match is wrong
  // (callsigns get reused), so show nothing rather than a misleading bar.
  if (totalKm < 50 || flownKm + remainingKm > totalKm * 1.6 + 200) return null
  const kmh = a.velMs * 3.6
  return {
    pct: Math.min(1, Math.max(0, flownKm / (flownKm + remainingKm || 1))),
    flownKm,
    remainingKm,
    totalKm,
    etaMin: kmh > 150 ? Math.round((remainingKm / kmh) * 60) : null,
  }
}