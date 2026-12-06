// Plain-math geo helpers (no three.js import, so the main bundle stays light).
// Vectors use the same convention as three's SphereGeometry equirectangular mapping.
export type V3 = [number, number, number]

const D2R = Math.PI / 180
export const EARTH_KM = 6371

export const toXYZ = (lat: number, lng: number): V3 => {
  const phi = (90 - lat) * D2R
  const th = (lng + 180) * D2R
  return [-Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)]
}

export const toLatLng = ([x, y, z]: V3) => {
  const r = Math.hypot(x, y, z)
  let lng = Math.atan2(z, -x) / D2R - 180
  if (lng < -180) lng += 360
  return { lat: Math.asin(y / r) / D2R, lng }
}

export const angleBetween = (a: V3, b: V3) =>
  Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])))

// Great-circle interpolation between two unit vectors.
export function slerp(a: V3, b: V3, t: number): V3 {
  const w = angleBetween(a, b)
  const s = Math.sin(w)
  if (s < 1e-6) return a
  const k1 = Math.sin((1 - t) * w) / s
  const k2 = Math.sin(t * w) / s
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]
}

export function bearing(lat1: number, lng1: number, lat2: number, lng2: number) {
  const p1 = lat1 * D2R
  const p2 = lat2 * D2R
  const dl = (lng2 - lng1) * D2R
  const y = Math.sin(dl) * Math.cos(p2)
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)
  return (Math.atan2(y, x) / D2R + 360) % 360
}