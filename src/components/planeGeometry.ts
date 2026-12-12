import * as THREE from 'three'

// A top-down airliner silhouette (nose along +Y, length 1) with a dark outline, like the icon on flight trackers.
// Built once and shared by every aircraft layer.

// Right half, nose to tail.
const half: [number, number][] = [
  [0, 0.5], [0.03, 0.44], [0.038, 0.3], [0.04, 0.14], [0.47, -0.07], [0.47, -0.14], [0.046, -0.05],
  [0.036, -0.28], [0.19, -0.41], [0.19, -0.47], [0.03, -0.42], [0.016, -0.5],
]
const outline: [number, number][] = [...half, ...half.slice(1).reverse().map(([x, y]): [number, number] => [-x, y])]

// Pushes every vertex outward along its mitred normal, giving an even border around the shape.
function grow(poly: [number, number][], d: number): [number, number][] {
  const n = poly.length
  const area = poly.reduce((a, p, i) => a + (p[0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * p[1]), 0) / 2
  const s = area > 0 ? 1 : -1
  const normal = (a: [number, number], b: [number, number]): [number, number] => {
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    return [(s * dy) / l, (-s * dx) / l]
  }
  return poly.map((p, i) => {
    const n1 = normal(poly[(i + n - 1) % n], p)
    const n2 = normal(p, poly[(i + 1) % n])
    const mx = n1[0] + n2[0]
    const my = n1[1] + n2[1]
    const ml = Math.hypot(mx, my) || 1
    const k = 1 / Math.max(0.35, (mx / ml) * n1[0] + (my / ml) * n1[1])
    return [p[0] + (mx / ml) * d * k, p[1] + (my / ml) * d * k]
  })
}

const geometry = (poly: [number, number][], z: number) => {
  const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y))))
  g.translate(0, 0, z)
  return g
}

export const planeFill = geometry(outline, 0)
export const planeOutline = geometry(grow(outline, 0.03), -0.01)

export const outlineMaterial = new THREE.MeshBasicMaterial({
  color: '#0a0e1a',
  side: THREE.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
})

// Planes keep a similar size on screen as you zoom, so they stay easy to see and tap.
export const planeScale = (cameraDistance: number) => 0.12 * THREE.MathUtils.clamp(Math.pow(cameraDistance / 6.5, 0.75), 0.55, 1.7)