import { config } from './config.js'

// Schedule lookups (one flight, or everything on a route) behind a cache and ONE shared monthly budget.
// The free aviationstack plan has a small monthly quota, so nothing here is ever called speculatively.

interface Leg {
  iata: string | null
  airport: string | null
  scheduled: string | null
  estimated: string | null
  actual: string | null
  delayMin: number | null
  terminal: string | null
  gate: string | null
}
export interface FlightInfo {
  status: string
  airline: string | null
  flightIata: string | null
  from: Leg
  to: Leg
  aircraft: { registration: string | null; icao: string | null }
}
export type RouteFlight = FlightInfo & { callsign: string | null }

export type LookupResult<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'none' }
  | { kind: 'unconfigured' }
  | { kind: 'quota' }
  | { kind: 'error' }

const TTL = { ok: 15 * 60_000, route: 30 * 60_000, none: 10 * 60_000, error: 60_000 }
const cache = new Map<string, { exp: number; value: LookupResult<unknown> }>()
const inflight = new Map<string, Promise<LookupResult<unknown>>>()

const monthKey = () => new Date().toISOString().slice(0, 7)
const usage = { month: monthKey(), used: 0 }
export const getUsage = () => ({ configured: config.scheduleEnabled, used: usage.used, budget: config.AVIATIONSTACK_MONTHLY_BUDGET })

const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null)
const numOrNull = (v: unknown) => (typeof v === 'number' ? v : null)
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {})

const leg = (v: unknown): Leg => {
  const o = obj(v)
  return {
    iata: str(o.iata), airport: str(o.airport), scheduled: str(o.scheduled), estimated: str(o.estimated),
    actual: str(o.actual), delayMin: numOrNull(o.delay), terminal: str(o.terminal), gate: str(o.gate),
  }
}

const toInfo = (f: Obj): FlightInfo => ({
  status: str(f.flight_status) ?? 'unknown',
  airline: str(obj(f.airline).name),
  flightIata: str(obj(f.flight).iata),
  from: leg(f.departure),
  to: leg(f.arrival),
  aircraft: { registration: str(obj(f.aircraft).registration), icao: str(obj(f.aircraft).icao) },
})

// Runs one upstream request. Returns the raw list, or a failure kind.
async function upstream(params: Record<string, string>): Promise<{ list: Obj[] } | { fail: 'quota' | 'error' }> {
  if (usage.month !== monthKey()) Object.assign(usage, { month: monthKey(), used: 0 })
  if (usage.used >= config.AVIATIONSTACK_MONTHLY_BUDGET) return { fail: 'quota' }
  usage.used++ // counted before the call so failed attempts also spend budget

  try {
    const url = new URL(`${config.AVIATIONSTACK_BASE}/flights`)
    url.search = new URLSearchParams({ access_key: config.AVIATIONSTACK_KEY!, ...params }).toString()
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    const body = obj(await res.json())
    if (!res.ok || body.error) {
      // Log the provider's error code only. Never log the URL: it contains the API key.
      console.error('[aviationstack] error', obj(body.error).code ?? res.status)
      return { fail: 'error' }
    }
    return { list: Array.isArray(body.data) ? body.data.map(obj) : [] }
  } catch (e) {
    console.error('[aviationstack] request failed', e instanceof Error ? e.name : 'unknown')
    return { fail: 'error' }
  }
}

// Cache + de-duplication + budget in one place. `map` turns the raw list into the result (or null = nothing found).
async function cached<T>(key: string, ttlOk: number, params: Record<string, string>, map: (list: Obj[]) => T | null): Promise<LookupResult<T>> {
  if (!config.scheduleEnabled) return { kind: 'unconfigured' }
  const hit = cache.get(key)
  if (hit && hit.exp > Date.now()) return hit.value as LookupResult<T>
  // If ten people ask for the same thing at once, only one upstream call is made.
  const pending = inflight.get(key)
  if (pending) return pending as Promise<LookupResult<T>>

  const p = (async (): Promise<LookupResult<unknown>> => {
    const r = await upstream(params)
    if ('fail' in r) {
      if (r.fail === 'error') cache.set(key, { exp: Date.now() + TTL.error, value: { kind: 'error' } })
      return { kind: r.fail }
    }
    const data = map(r.list)
    const value: LookupResult<unknown> = data === null ? { kind: 'none' } : { kind: 'ok', data }
    cache.set(key, { exp: Date.now() + (data === null ? TTL.none : ttlOk), value })
    return value
  })().finally(() => inflight.delete(key))

  inflight.set(key, p)
  return p as Promise<LookupResult<T>>
}

export const lookupFlight = (callsign: string) =>
  cached<FlightInfo>(`f:${callsign}`, TTL.ok, { flight_icao: callsign, limit: '5' }, (list) => {
    const f = list.find((x) => x.flight_status === 'active') ?? list[0]
    return f ? toInfo(f) : null
  })

// Every (non-codeshare) flight on a route today. from/to are IATA airport codes; at least one is required.
export const lookupRoute = (from: string | undefined, to: string | undefined) => {
  const params: Record<string, string> = { limit: '100' }
  if (from) params.dep_iata = from
  if (to) params.arr_iata = to
  return cached<RouteFlight[]>(`r:${from ?? '*'}:${to ?? '*'}`, TTL.route, params, (list) => {
    const flights = list
      .filter((f) => !obj(f.flight).codeshared) // keep the operating carrier only
      .map((f) => ({ ...toInfo(f), callsign: str(obj(f.flight).icao) }))
      .sort((a, b) => (a.from.scheduled ?? '').localeCompare(b.from.scheduled ?? ''))
    return flights.length ? flights : null
  })
}