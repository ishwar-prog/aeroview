import { config } from './config.js'

// Schedule / status lookup for ONE flight, on demand, behind a cache and a hard monthly budget.
// The free aviationstack plan has a small monthly quota, so we never call it speculatively.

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
export type LookupResult =
  | { kind: 'ok'; data: FlightInfo }
  | { kind: 'none' }
  | { kind: 'unconfigured' }
  | { kind: 'quota' }
  | { kind: 'error' }

const TTL = { ok: 15 * 60_000, none: 10 * 60_000, error: 60_000 }
const cache = new Map<string, { exp: number; value: LookupResult }>()
const inflight = new Map<string, Promise<LookupResult>>()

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

function remember(callsign: string, value: LookupResult, ttl: number) {
  cache.set(callsign, { exp: Date.now() + ttl, value })
  return value
}

async function fetchFlight(callsign: string): Promise<LookupResult> {
  if (usage.month !== monthKey()) Object.assign(usage, { month: monthKey(), used: 0 })
  if (usage.used >= config.AVIATIONSTACK_MONTHLY_BUDGET) return { kind: 'quota' }
  usage.used++ // counted before the call so failed attempts also spend budget

  try {
    const url = new URL(`${config.AVIATIONSTACK_BASE}/flights`)
    url.search = new URLSearchParams({ access_key: config.AVIATIONSTACK_KEY!, flight_icao: callsign, limit: '5' }).toString()
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    const body = obj(await res.json())
    if (!res.ok || body.error) {
      // Log the provider's error code only. Never log the URL: it contains the API key.
      console.error('[aviationstack] error', obj(body.error).code ?? res.status)
      return remember(callsign, { kind: 'error' }, TTL.error)
    }
    const list = Array.isArray(body.data) ? body.data.map(obj) : []
    const f = list.find((x) => x.flight_status === 'active') ?? list[0]
    if (!f) return remember(callsign, { kind: 'none' }, TTL.none)

    const data: FlightInfo = {
      status: str(f.flight_status) ?? 'unknown',
      airline: str(obj(f.airline).name),
      flightIata: str(obj(f.flight).iata),
      from: leg(f.departure),
      to: leg(f.arrival),
      aircraft: { registration: str(obj(f.aircraft).registration), icao: str(obj(f.aircraft).icao) },
    }
    return remember(callsign, { kind: 'ok', data }, TTL.ok)
  } catch (e) {
    console.error('[aviationstack] request failed', e instanceof Error ? e.name : 'unknown')
    return remember(callsign, { kind: 'error' }, TTL.error)
  }
}

export async function lookupFlight(callsign: string): Promise<LookupResult> {
  if (!config.scheduleEnabled) return { kind: 'unconfigured' }
  const hit = cache.get(callsign)
  if (hit && hit.exp > Date.now()) return hit.value
  // If ten people tap the same flight at once, only one upstream call is made.
  const pending = inflight.get(callsign)
  if (pending) return pending
  const p = fetchFlight(callsign).finally(() => inflight.delete(callsign))
  inflight.set(callsign, p)
  return p
}