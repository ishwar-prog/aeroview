import { useEffect, useState } from 'react'
import type { FlightInfo } from './live'
import type { FlightStatus } from './types'

// "Which flights run between A and B today?" Answered by our server (aviationstack), cached for 30 minutes.

const API = import.meta.env.VITE_API_BASE ?? ''

export type RouteFlight = FlightInfo & { callsign: string | null }
export type RouteState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; flights: RouteFlight[] }
  | { kind: 'none' | 'unconfigured' | 'quota' | 'error' }

const cache = new Map<string, RouteState>()

export function useRouteFlights(from: string | null, to: string | null): RouteState {
  const [state, setState] = useState<RouteState>({ kind: 'idle' })

  useEffect(() => {
    if (!from && !to) {
      setState({ kind: 'idle' })
      return
    }
    const key = `${from ?? '*'}:${to ?? '*'}`
    const cached = cache.get(key)
    if (cached) {
      setState(cached)
      return
    }
    let alive = true
    setState({ kind: 'loading' })
    const qs = new URLSearchParams()
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    fetch(`${API}/api/route?${qs}`)
      .then(async (res): Promise<RouteState> => {
        if (res.ok) return { kind: 'ok', flights: ((await res.json()) as { flights: RouteFlight[] }).flights }
        if (res.status === 404) return { kind: 'none' }
        if (res.status === 501) return { kind: 'unconfigured' }
        if (res.status === 429) return { kind: 'quota' }
        return { kind: 'error' }
      })
      .catch((): RouteState => ({ kind: 'error' }))
      .then((s) => {
        if (s.kind !== 'error' && s.kind !== 'quota') cache.set(key, s)
        if (alive) setState(s)
      })
    return () => {
      alive = false
    }
  }, [from, to])

  return state
}

export function routeStatus(f: FlightInfo): FlightStatus {
  const delayed = (f.from.delayMin ?? 0) >= 15 || (f.to.delayMin ?? 0) >= 15
  switch (f.status) {
    case 'cancelled':
      return 'cancelled'
    case 'landed':
      return 'landed'
    case 'incident':
    case 'diverted':
      return 'delayed'
    case 'active':
      return delayed ? 'delayed' : 'airborne'
    default:
      return delayed ? 'delayed' : 'scheduled'
  }
}