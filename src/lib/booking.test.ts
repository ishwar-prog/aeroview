import { describe, expect, it } from 'vitest'
import { addDays, bookingLinks, defaultTravelDate, isValidDate, todayISO } from './booking'

const future = addDays(todayISO(), 10)

describe('bookingLinks', () => {
  it('builds three links on allow-listed hosts', () => {
    const links = bookingLinks('BOM', 'HND', future)!
    expect(links).toHaveLength(3)
    for (const l of links) expect(l.url).toMatch(/^https:\/\/(www\.google\.com|www\.skyscanner\.net|www\.kayak\.com)\//)
  })

  it('rejects anything that is not a plain airport code or a real, current date', () => {
    expect(bookingLinks('BOM;evil', 'HND', future)).toBeNull()
    expect(bookingLinks('bom', 'HND', future)).toBeNull()
    expect(bookingLinks('BOM', 'BOM', future)).toBeNull()
    expect(bookingLinks('BOM', 'HND', '2026-02-31')).toBeNull()
    expect(bookingLinks('BOM', 'HND', addDays(todayISO(), -1))).toBeNull()
    expect(bookingLinks('BOM', 'HND', `${future}&x=<script>`)).toBeNull()
  })
})

describe('dates', () => {
  it('handles leap years', () => {
    expect(isValidDate('2028-02-29')).toBe(true)
    expect(isValidDate('2027-02-29')).toBe(false)
  })

  it('never suggests a date in the past', () => {
    const tomorrow = addDays(todayISO(), 1)
    expect(defaultTravelDate(null)).toBe(tomorrow)
    expect(defaultTravelDate(`${todayISO()}T10:00:00+00:00`)).toBe(tomorrow)
    expect(defaultTravelDate(`${future}T10:00:00+00:00`)).toBe(future)
  })
})