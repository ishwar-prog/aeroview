import { useEffect, useState } from 'react'
import { angleBetween, toXYZ } from './geo'
import type { SimFlight } from './flights'

// ~4,000 airports with scheduled service (OurAirports, public domain). The data ships as a separate chunk
// that is only downloaded when the dashboard needs it.
export interface AirportRecord {
  iata: string
  name: string
  city: string
  country: string
  lat: number
  lng: number
  size: 'L' | 'M' | 'S'
}
interface Entry {
  a: AirportRecord
  city: string
  name: string
}
export interface AirportIndex {
  byIata: Map<string, AirportRecord>
  entries: Entry[]
}

let loading: Promise<AirportIndex> | null = null

export function loadAirports(): Promise<AirportIndex> {
  loading ??= import('@/data/airports.json').then((m) => {
    const rows = m.default as unknown as [string, string, string, string, number, number, 'L' | 'M' | 'S'][]
    const list = rows.map(([iata, name, city, country, lat, lng, size]): AirportRecord => ({ iata, name, city, country, lat, lng, size }))
    return {
      byIata: new Map(list.map((a) => [a.iata, a])),
      entries: list.map((a) => ({ a, city: a.city.toLowerCase(), name: a.name.toLowerCase() })),
    }
  })
  return loading
}

export function useAirports(): AirportIndex | null {
  const [index, setIndex] = useState<AirportIndex | null>(null)
  useEffect(() => {
    let alive = true
    void loadAirports().then((i) => alive && setIndex(i))
    return () => {
      alive = false
    }
  }, [])
  return index
}

const sizeBonus = { L: 6, M: 3, S: 0 }

// Typing "mum", "bom", "tokyo" or "heathrow" all find the right airport. Bigger airports rank first.
export function searchAirports(index: AirportIndex | null, query: string, limit = 7): AirportRecord[] {
  const q = query.trim().toLowerCase()
  if (!index || q.length < 2) return []
  const scored: [number, AirportRecord][] = []
  for (const { a, city, name } of index.entries) {
    const code = a.iata.toLowerCase()
    let s = 0
    if (code === q) s = 100
    else if (city.startsWith(q)) s = 80
    else if (code.startsWith(q)) s = 70
    else if (name.includes(q)) s = 40
    else if (city.includes(q)) s = 30
    if (s) scored.push([s + sizeBonus[a.size], a])
  }
  return scored.sort((x, y) => y[0] - x[0]).slice(0, limit).map((x) => x[1])
}

export const airportLabel = (a: AirportRecord) => `${a.city} (${a.iata})`

// A route line between two airports, in the shape the globe already knows how to draw.
export function routeArc(a: AirportRecord, b: AirportRecord): SimFlight {
  const A = toXYZ(a.lat, a.lng)
  const B = toXYZ(b.lat, b.lng)
  return {
    id: 'route-arc', callsign: '', airline: '', airlineName: '', from: a, to: b, status: 'airborne',
    a: A, b: B, angle: angleBetween(A, B), hours: 0, durationMs: 1, phase: 0,
  }
}