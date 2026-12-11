import { useStored } from './storage'

// Favourite airlines, routes and flights, saved in this browser only.

export interface FavRoute {
  from: string // IATA
  to: string
}
export interface FavFlight {
  key: string // flight number (AI306) or, failing that, the callsign (AIC306)
  callsign: string | null
  flightIata: string | null
  airline: string | null
  from: string | null
  to: string | null
}
export interface Favourites {
  airlines: string[] // ICAO prefixes, e.g. AIC
  routes: FavRoute[]
  flights: FavFlight[]
}

const LIMITS = { airlines: 30, routes: 20, flights: 50 }
const CODE3 = /^[A-Z]{3}$/
const CALLSIGN = /^[A-Z0-9]{3,8}$/
const FLIGHT_KEY = /^[A-Z0-9]{2,8}$/

const code = (v: unknown, re: RegExp) => (typeof v === 'string' && re.test(v) ? v : null)
const name = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v.slice(0, 60) : null)
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

export function makeFavFlight(x: {
  callsign: string | null
  flightIata: string | null
  airline: string | null
  from: string | null
  to: string | null
}): FavFlight | null {
  const callsign = code(x.callsign, CALLSIGN)
  const flightIata = code(x.flightIata, FLIGHT_KEY)
  const key = flightIata ?? callsign
  if (!key) return null
  return { key, callsign, flightIata, airline: name(x.airline), from: code(x.from, CODE3), to: code(x.to, CODE3) }
}

export function parseFavourites(raw: unknown): Favourites {
  const o = obj(raw)
  const airlines = list(o.airlines).map((a) => code(a, CODE3)).filter((a): a is string => a !== null)
  const routes = list(o.routes)
    .map((r) => ({ from: code(obj(r).from, CODE3), to: code(obj(r).to, CODE3) }))
    .filter((r): r is FavRoute => r.from !== null && r.to !== null)
  const flights = list(o.flights)
    .map((f) => makeFavFlight({ callsign: obj(f).callsign as string, flightIata: obj(f).flightIata as string, airline: obj(f).airline as string, from: obj(f).from as string, to: obj(f).to as string }))
    .filter((f): f is FavFlight => f !== null)
  return {
    airlines: [...new Set(airlines)].slice(0, LIMITS.airlines),
    routes: routes.slice(0, LIMITS.routes),
    flights: flights.slice(0, LIMITS.flights),
  }
}

export function useFavourites() {
  const [favs, setFavs] = useStored<Favourites>('favourites', parseFavourites)

  const hasAirline = (icao: string) => favs.airlines.includes(icao)
  const hasRoute = (from: string, to: string) => favs.routes.some((r) => r.from === from && r.to === to)
  const hasFlight = (key: string) => favs.flights.some((f) => f.key === key)

  const toggleAirline = (icao: string) =>
    setFavs((f) => ({
      ...f,
      airlines: f.airlines.includes(icao) ? f.airlines.filter((a) => a !== icao) : [icao, ...f.airlines].slice(0, LIMITS.airlines),
    }))

  const toggleRoute = (from: string, to: string) =>
    setFavs((f) => ({
      ...f,
      routes: f.routes.some((r) => r.from === from && r.to === to)
        ? f.routes.filter((r) => !(r.from === from && r.to === to))
        : [{ from, to }, ...f.routes].slice(0, LIMITS.routes),
    }))

  const toggleFlight = (flight: FavFlight) =>
    setFavs((f) => ({
      ...f,
      flights: f.flights.some((x) => x.key === flight.key)
        ? f.flights.filter((x) => x.key !== flight.key)
        : [flight, ...f.flights].slice(0, LIMITS.flights),
    }))

  return { favs, hasAirline, hasRoute, hasFlight, toggleAirline, toggleRoute, toggleFlight }
}