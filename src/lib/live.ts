import { useEffect, useState } from 'react'
import { toXYZ, type V3 } from './geo'

// Client side of the live data feed: fetches the cached worldwide snapshot from our own API,
// and moves each aircraft forward between snapshots (dead reckoning) so motion is smooth.

const API = import.meta.env.VITE_API_BASE ?? '' // '' = same origin (Vite proxy in dev)
const EARTH_M = 6_371_000
const D2R = Math.PI / 180

export interface LiveAircraft {
  id: string // icao24
  callsign: string
  lat: number
  lng: number
  altM: number
  velMs: number
  track: number
  vrMs: number
}
export interface LiveSnapshot {
  version: string
  time: number // unix seconds the positions are valid for
  fetchedAt: number
  aircraft: LiveAircraft[]
}

type Row = [string, string, number, number, number, number, number, number]

function parse(j: { version: string; time: number; fetchedAt: number; a: Row[] }): LiveSnapshot {
  return {
    version: j.version,
    time: j.time,
    fetchedAt: j.fetchedAt,
    aircraft: j.a.map(([id, callsign, lat, lng, altM, velMs, track, vrMs]) => ({ id, callsign, lat, lng, altM, velMs, track, vrMs })),
  }
}

export type LiveState = { status: 'loading' | 'live' | 'offline'; snapshot: LiveSnapshot | null }

export function useLiveAircraft(pollMs = 30_000): LiveState {
  const [state, setState] = useState<LiveState>({ status: 'loading', snapshot: null })

  useEffect(() => {
    let alive = true
    let timer = 0
    let etag: string | null = null
    let warmingTries = 0
    let ctrl = new AbortController()

    const tick = async () => {
      let next = pollMs
      try {
        const res = await fetch(`${API}/api/aircraft`, {
          headers: etag ? { 'If-None-Match': etag } : {},
          signal: ctrl.signal,
        })
        if (res.status === 503) {
          warmingTries++
          next = warmingTries === 1 ? 5_000 : warmingTries === 2 ? 15_000 : pollMs
          if (warmingTries >= 2) {
            setState((s) => (s.snapshot ? s : { status: 'offline', snapshot: null }))
          }
        } else if (res.ok) {
          warmingTries = 0
          etag = res.headers.get('etag')
          setState({ status: 'live', snapshot: parse(await res.json()) })
        } else if (res.status !== 304) {
          throw new Error(String(res.status))
        }
      } catch {
        if (!alive || ctrl.signal.aborted) return
        setState((s) => (s.snapshot ? s : { status: 'offline', snapshot: null }))
        next = 15_000
      }
      if (alive && !document.hidden) timer = window.setTimeout(tick, next)
    }

    const pause = () => {
      ctrl.abort()
      window.clearTimeout(timer)
      timer = 0
    }
    const resume = () => {
      if (!alive || document.hidden) return
      pause()
      ctrl = new AbortController()
      void tick()
    }
    const onVis = () => {
      if (document.hidden) pause()
      else resume()
    }
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) resume()
    }

    void tick()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', pause)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      alive = false
      pause()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', pause)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [pollMs])

  return state
}

export function filterLive(list: LiveAircraft[], query: string): LiveAircraft[] {
  const q = query.trim().toLowerCase()
  if (!q) return list
  return list.filter((a) => a.callsign.toLowerCase().includes(q) || a.id.includes(q))
}

// Where the aircraft is now, moving along its heading on a great circle from the snapshot position.
export function extrapolate(a: LiveAircraft, dtSec: number) {
  const d = (a.velMs * Math.min(Math.max(dtSec, 0), 900)) / EARTH_M
  const b = a.track * D2R
  const p1 = a.lat * D2R
  const l1 = a.lng * D2R
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b))
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2))
  return { lat: p2 / D2R, lng: ((((l2 / D2R + 180) % 360) + 360) % 360) - 180 }
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

// Precomputes, per aircraft, its start point p, travel direction d (unit, tangent to the globe), height lift
// and angular speed. Position after t seconds = p*cos(w*t) + d*sin(w*t), which is exactly a great-circle path.
export function prepare(list: LiveAircraft[]) {
  const n = list.length
  const p = new Float32Array(n * 3)
  const d = new Float32Array(n * 3)
  const lift = new Float32Array(n)
  const w = new Float32Array(n)
  list.forEach((a, i) => {
    const p0 = toXYZ(a.lat, a.lng)
    const lat = Math.min(89.9, Math.max(-89.9, a.lat))
    const e = norm(sub(toXYZ(lat, a.lng + 0.05), p0))
    const sgn = lat > 89 ? -1 : 1
    const nn = norm(sub(toXYZ(lat + 0.05 * sgn, a.lng), p0)).map((x) => x * sgn) as V3
    const b = a.track * D2R
    let dir: V3 = [nn[0] * Math.cos(b) + e[0] * Math.sin(b), nn[1] * Math.cos(b) + e[1] * Math.sin(b), nn[2] * Math.cos(b) + e[2] * Math.sin(b)]
    const dot = dir[0] * p0[0] + dir[1] * p0[1] + dir[2] * p0[2]
    dir = norm([dir[0] - p0[0] * dot, dir[1] - p0[1] * dot, dir[2] - p0[2] * dot])
    p.set(p0, i * 3)
    d.set(dir, i * 3)
    lift[i] = 1.008 + Math.min(1, a.altM / 12000) * 0.03
    w[i] = a.velMs / EARTH_M
  })
  return { n, p, d, lift, w }
}

// ---- Flight schedule/status lookup (our server -> aviationstack) ----

export interface Leg {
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
export type InfoState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: FlightInfo }
  | { kind: 'none' | 'unconfigured' | 'quota' | 'error' }

const infoCache = new Map<string, InfoState>()

export function useFlightInfo(callsign: string | null): InfoState {
  const [state, setState] = useState<InfoState>({ kind: 'idle' })

  useEffect(() => {
    if (!callsign) {
      setState({ kind: 'idle' })
      return
    }
    const cached = infoCache.get(callsign)
    if (cached) {
      setState(cached)
      return
    }
    let alive = true
    setState({ kind: 'loading' })
    fetch(`${API}/api/flight/${encodeURIComponent(callsign)}`)
      .then(async (res): Promise<InfoState> => {
        if (res.ok) return { kind: 'ok', data: (await res.json()) as FlightInfo }
        if (res.status === 404) return { kind: 'none' }
        if (res.status === 501) return { kind: 'unconfigured' }
        if (res.status === 429) return { kind: 'quota' }
        return { kind: 'error' }
      })
      .catch((): InfoState => ({ kind: 'error' }))
      .then((s) => {
        if (s.kind !== 'error' && s.kind !== 'quota') infoCache.set(callsign, s)
        if (alive) setState(s)
      })
    return () => {
      alive = false
    }
  }, [callsign])

  return state
}