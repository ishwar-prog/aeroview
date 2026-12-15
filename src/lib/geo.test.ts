import { describe, expect, it } from 'vitest'
import { angleBetween, bearing, slerp, toLatLng, toXYZ } from './geo'

describe('geo', () => {
  it('converts lat/lng to a point and back', () => {
    for (const [lat, lng] of [[19.09, 72.87], [-33.94, 151.18], [60, 179.9], [0, 0], [-45, -120]]) {
      const back = toLatLng(toXYZ(lat, lng))
      expect(back.lat).toBeCloseTo(lat, 4)
      expect(back.lng).toBeCloseTo(lng, 4)
    }
  })

  it('slerp hits both ends and stays on the sphere', () => {
    const a = toXYZ(19.09, 72.87)
    const b = toXYZ(35.55, 139.78)
    expect(slerp(a, b, 0)[0]).toBeCloseTo(a[0], 6)
    expect(slerp(a, b, 1)[2]).toBeCloseTo(b[2], 6)
    const m = slerp(a, b, 0.5)
    expect(Math.hypot(...m)).toBeCloseTo(1, 6)
    expect(angleBetween(a, m) + angleBetween(m, b)).toBeCloseTo(angleBetween(a, b), 6)
  })

  it('bearing: due east along the equator is 90 degrees', () => {
    expect(bearing(0, 0, 0, 10)).toBeCloseTo(90, 4)
  })
})