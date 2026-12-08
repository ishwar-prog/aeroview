import type { FlightStatus } from './types'

export const statusLabel = (s: FlightStatus | 'all') =>
  s === 'all' ? 'Any status' : s[0].toUpperCase() + s.slice(1)

// aviationstack times are local to each airport (their "+00:00" offset is not real), so show the clock part as-is.
export const clock = (iso: string | null) => (iso ? iso.slice(11, 16) : '--:--')

export const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1)

export const formatDuration = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`

export const formatKm = (km: number) => `${Math.round(km).toLocaleString()} km`