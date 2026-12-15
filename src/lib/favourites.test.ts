import { describe, expect, it } from 'vitest'
import { makeFavFlight, parseFavourites } from './favourites'
import { parsePreferences } from './preferences'

describe('parseFavourites (stored data is untrusted)', () => {
  it('returns empty lists for missing or wrong-typed data', () => {
    const empty = { airlines: [], routes: [], flights: [] }
    expect(parseFavourites(undefined)).toEqual(empty)
    expect(parseFavourites('garbage')).toEqual(empty)
    expect(parseFavourites(42)).toEqual(empty)
  })

  it('drops invalid entries and duplicates, truncates long text', () => {
    const p = parseFavourites({
      airlines: ['AIC', 'aic', '<script>', 5, null, 'AIC'],
      routes: [{ from: 'BOM', to: 'HND' }, { from: 'BOM' }, { from: '<b>', to: 'HND' }, 'x'],
      flights: [{ callsign: 'AIC306', flightIata: 'AI306', airline: 'x'.repeat(500), from: 'BOM', to: 'HND' }, { callsign: '!!' }, {}],
    })
    expect(p.airlines).toEqual(['AIC'])
    expect(p.routes).toHaveLength(1)
    expect(p.flights).toHaveLength(1)
    expect(p.flights[0].airline).toHaveLength(60)
  })

  it('caps list sizes', () => {
    const many = Array.from({ length: 100 }, (_, i) => String.fromCharCode(65 + (i % 26), 65 + (Math.floor(i / 26) % 26), 65))
    expect(parseFavourites({ airlines: many }).airlines.length).toBeLessThanOrEqual(30)
  })

  it('rejects a flight with no usable identifier', () => {
    expect(makeFavFlight({ callsign: null, flightIata: null, airline: null, from: null, to: null })).toBeNull()
  })
})

describe('parsePreferences', () => {
  it('clamps and validates', () => {
    expect(parsePreferences({ mode: 7, autoRotate: 'yes', rotateSpeed: 99, atmosphere: false })).toEqual({
      mode: 0,
      autoRotate: true,
      rotateSpeed: 2,
      atmosphere: false,
    })
    expect(parsePreferences(NaN).mode).toBe(0)
    expect(parsePreferences({ rotateSpeed: NaN }).rotateSpeed).toBe(0.3)
  })
})