import { describe, expect, it } from 'vitest'
import type { LiveAircraft } from './live'
import { distanceKm, flightPhase, flightProgress } from './progress'

const BOM = { lat: 19.0887, lng: 72.8679 }
const HND = { lat: 35.5497, lng: 139.787 }
const plane = { velMs: 250 } as LiveAircraft

describe('progress', () => {
  it('measures Mumbai to Tokyo at about 6,700 km', () => {
    const km = distanceKm(BOM, HND)
    expect(km).toBeGreaterThan(6600)
    expect(km).toBeLessThan(6900)
  })

  it('reports progress and ETA for an aircraft partway along the route', () => {
    const p = flightProgress(plane, { lat: 20, lng: 105 }, BOM, HND)!
    expect(p.pct).toBeGreaterThan(0.3)
    expect(p.pct).toBeLessThan(0.7)
    expect(p.etaMin).toBeGreaterThan(0)
  })

  it('refuses to guess when the aircraft is nowhere near the route', () => {
    expect(flightProgress(plane, { lat: 40, lng: -30 }, BOM, HND)).toBeNull()
  })

  it('names the flight phase', () => {
    expect(flightPhase(11000, 0)).toBe('Cruising')
    expect(flightPhase(3000, 10)).toBe('Climbing')
    expect(flightPhase(5000, -8)).toBe('Descending')
    expect(flightPhase(2000, 0)).toBe('Level')
  })
})