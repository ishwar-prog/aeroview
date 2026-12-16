import { config } from './config.js'

// One background loop polls OpenSky for the whole world and keeps the result in memory.
// If OpenSky drops packets from cloud hosting IPs (e.g. Render/AWS), it falls back to adsb.lol hubs.
// Every visitor reads that cached snapshot, so upstream usage is constant no matter how many users there are.

export type Row = [icao24: string, callsign: string, lat: number, lng: number, altM: number, velMs: number, track: number, vrMs: number]
export interface Snapshot {
  version: string
  time: number
  fetchedAt: number
  count: number
  json: string // pre-serialised response body, built once per poll
}

const TOKEN_URL = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token'
const STATES_URL = 'https://opensky-network.org/api/states/all'
const ANON_POLL_SECONDS = 900 // anonymous = 400 credits/day = 100 worldwide polls/day
const FALLBACK_POLL_SECONDS = 900 // 5 hubs every 15 min stays well within adsb.lol's 500 req/day keyless limit

const FALLBACK_HUBS: [number, number][] = [
  [51.47, -0.45],   // Europe (London)
  [40.64, -73.78],  // North America (New York)
  [25.25, 55.37],   // Middle East (Dubai)
  [19.09, 72.87],   // South Asia (Mumbai)
  [35.55, 139.78],  // East Asia (Tokyo)
]

let token: { value: string; expiresAt: number } | null = null
let snapshot: Snapshot | null = null
let source: 'opensky' | 'adsb.lol' | null = null
let lastError: string | null = null
let failures = 0

export const getSnapshot = () => snapshot
export const getStatus = () => ({
  authed: config.openskyAuthed,
  source,
  count: snapshot?.count ?? 0,
  ageSec: snapshot ? Math.round((Date.now() - snapshot.fetchedAt) / 1000) : null,
  lastError,
})

async function getToken(): Promise<string | null> {
  if (!config.openskyAuthed) return null
  if (token && Date.now() < token.expiresAt) return token.value
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.OPENSKY_CLIENT_ID!,
      client_secret: config.OPENSKY_CLIENT_SECRET!,
    }),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`token request failed (${res.status})`)
  const j = (await res.json()) as { access_token: string; expires_in?: number }
  // Tokens last 30 min; refresh a minute early.
  token = { value: j.access_token, expiresAt: Date.now() + ((j.expires_in ?? 1800) - 60) * 1000 }
  return token.value
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

function buildSnapshot(time: number, rows: Row[]): Snapshot {
  const version = String(time)
  const fetchedAt = Date.now()
  return { version, time, fetchedAt, count: rows.length, json: JSON.stringify({ version, time, fetchedAt, count: rows.length, a: rows }) }
}

function normalise(time: number, states: unknown[][]): Snapshot {
  const rows: Row[] = []
  for (const s of states) {
    const lng = s[5]
    const lat = s[6]
    if (typeof lat !== 'number' || typeof lng !== 'number' || s[8] === true) continue // no position, or on the ground
    rows.push([
      String(s[0]),
      typeof s[1] === 'string' ? s[1].trim() : '',
      round(lat, 3),
      round(lng, 3),
      Math.round(num(s[7] ?? s[13])),
      Math.round(num(s[9])),
      Math.round(num(s[10])),
      round(num(s[11]), 1),
    ])
  }
  return buildSnapshot(time, rows)
}

interface AdsbAircraft {
  hex?: unknown
  flight?: unknown
  lat?: unknown
  lon?: unknown
  alt_baro?: unknown
  alt_geom?: unknown
  gs?: unknown
  track?: unknown
  baro_rate?: unknown
  geom_rate?: unknown
}

async function fetchAdsbLolFallback(): Promise<Snapshot> {
  const seen = new Set<string>()
  const rows: Row[] = []
  let nowSec = Math.floor(Date.now() / 1000)

  const results = await Promise.allSettled(
    FALLBACK_HUBS.map(async ([latHub, lonHub]) => {
      const res = await fetch(`https://api.adsb.lol/v2/point/${latHub}/${lonHub}/250`, {
        signal: AbortSignal.timeout(12_000),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as { now?: number; ac?: AdsbAircraft[] }
    }),
  )

  for (const r of results) {
    if (r.status !== 'fulfilled') continue
    const body = r.value
    if (typeof body.now === 'number' && Number.isFinite(body.now)) {
      nowSec = Math.round(body.now > 1e12 ? body.now / 1000 : body.now)
    }
    for (const a of body.ac ?? []) {
      const hex = typeof a.hex === 'string' ? a.hex.trim().toLowerCase() : ''
      if (!hex || seen.has(hex)) continue
      if (typeof a.lat !== 'number' || typeof a.lon !== 'number') continue
      if (a.alt_baro === 'ground') continue
      seen.add(hex)

      const altFt = typeof a.alt_baro === 'number' ? a.alt_baro : num(a.alt_geom)
      const gsKt = num(a.gs)
      const vrFpm = typeof a.baro_rate === 'number' ? a.baro_rate : num(a.geom_rate)
      rows.push([
        hex,
        typeof a.flight === 'string' ? a.flight.trim() : '',
        round(a.lat, 3),
        round(a.lon, 3),
        Math.round(altFt * 0.3048),
        Math.round(gsKt * 0.514444),
        Math.round(num(a.track)),
        round(vrFpm * 0.00508, 1),
      ])
    }
  }
  if (rows.length === 0) throw new Error('adsb.lol returned 0 aircraft')
  return buildSnapshot(nowSec, rows)
}

function errDetail(e: unknown): string {
  if (!(e instanceof Error)) return 'unknown error'
  const cause = (e as { cause?: unknown }).cause
  if (cause && typeof cause === 'object') {
    const c = cause as { code?: unknown; message?: unknown }
    const parts = [typeof c.code === 'string' ? c.code : '', typeof c.message === 'string' ? c.message : ''].filter(Boolean)
    if (parts.length) return `${e.message} (${parts.join(': ')})`
  }
  return e.message
}

// Returns how long to wait before the next poll.
async function poll(): Promise<number> {
  const base = config.openskyAuthed ? config.OPENSKY_POLL_SECONDS : Math.max(config.OPENSKY_POLL_SECONDS, ANON_POLL_SECONDS)
  let stage = 'token'
  let tokenErr: string | null = null
  try {
    let t: string | null = null
    try {
      t = await getToken()
    } catch (e) {
      // If OpenSky's auth server is unreachable, try anonymous /states/all before giving up.
      tokenErr = errDetail(e)
      console.warn('[opensky] token:', tokenErr)
    }
    stage = 'states'
    const res = await fetch(STATES_URL, {
      headers: t ? { Authorization: `Bearer ${t}` } : {},
      signal: AbortSignal.timeout(45_000),
    })
    if (res.status === 401 && t) {
      token = null // expired or revoked: fetch a fresh one on the next loop
      return 5_000
    }
    if (res.status === 429) {
      const wait = Number(res.headers.get('x-rate-limit-retry-after-seconds')) || 3600
      lastError = `rate limited, retrying in ${wait}s`
      console.warn('[opensky]', lastError)
      return wait * 1000
    }
    if (!res.ok) throw new Error(`states request failed (${res.status})`)
    const body = (await res.json()) as { time: number; states: unknown[][] | null }
    snapshot = normalise(body.time, body.states ?? [])
    source = 'opensky'
    lastError = null
    failures = 0
    console.log(`[opensky] ${snapshot.count} airborne aircraft${t ? '' : ' (anonymous)'}`)
    return (t ? base : Math.max(base, ANON_POLL_SECONDS)) * 1000
  } catch (e) {
    failures++
    const detail = errDetail(e)
    const openskyErr = tokenErr ? `token: ${tokenErr} | ${stage}: ${detail}` : `${stage}: ${detail}`
    console.error('[opensky]', openskyErr)

    // When OpenSky drops cloud provider IPs, fall back to adsb.lol regional hubs so live flights still work.
    try {
      snapshot = await fetchAdsbLolFallback()
      source = 'adsb.lol'
      lastError = `opensky unavailable (${openskyErr}); using adsb.lol fallback`
      console.log(`[adsb.lol] ${snapshot.count} airborne aircraft (fallback)`)
      return FALLBACK_POLL_SECONDS * 1000
    } catch (fbErr) {
      lastError = `${openskyErr} | fallback: ${errDetail(fbErr)}`
      console.error('[adsb.lol]', errDetail(fbErr))
      const retrySec = snapshot ? Math.min(base * 2 ** failures, 900) : Math.min(15 * 2 ** (failures - 1), 300)
      return retrySec * 1000
    }
  }
}

export function startPolling() {
  const loop = async () => {
    const wait = await poll()
    setTimeout(loop, wait)
  }
  void loop()
}
