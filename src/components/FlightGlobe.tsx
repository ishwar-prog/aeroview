import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'
import { airports, pointAt, progress, statusColor, type SimFlight } from '@/lib/flights'
import { toXYZ } from '@/lib/geo'
import { cn } from '@/lib/utils'
import type { LiveAircraft } from '@/lib/live'
import LiveAircraftLayer from '@/components/LiveAircraftLayer'
import { outlineMaterial, planeFill, planeOutline, planeScale } from '@/components/planeGeometry'

export type GlobeSkin = 'earth' | 'routes' | 'map'

const R = 2
// TODO before launch: download this image into /public/textures and point to it, so the hero doesn't depend on a third-party CDN.
const EARTH_URL = 'https://cdn.21st.dev/assets/localized/228deba2e4b600146bdcb6cfa359b8ead6aacc2b1c13550a29cd82824cfa1c01.jpg'

const palettes = {
  map: { ocean: '#0b1226', land: '#c9cdd6', border: '#8d95a8' },
  routes: { ocean: '#04060d', land: '#10162a', border: '#1d2a4d' },
}

// Draws an equirectangular world map once and uses it as the sphere texture.
function drawMap(p: { ocean: string; land: string; border: string }) {
  const W = 2048
  const H = 1024
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = p.ocean
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = p.land
  ctx.strokeStyle = p.border
  ctx.lineWidth = 1.2
  ctx.lineJoin = 'round'

  const topo = world as unknown as { objects: { countries: never } }
  const countries = feature(topo as never, topo.objects.countries) as unknown as GeoJSON.FeatureCollection
  for (const feat of countries.features) {
    const g = feat.geometry
    const polys: number[][][][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
    for (const poly of polys) {
      ctx.beginPath()
      for (const ring of poly) {
        ring.forEach(([lng, lat], i) => {
          const x = ((lng + 180) / 360) * W
          const y = ((90 - lat) / 180) * H
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.closePath()
      }
      ctx.fill('evenodd')
      ctx.stroke()
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function MapSphere({ palette }: { palette: 'map' | 'routes' }) {
  const tex = useMemo(() => drawMap(palettes[palette]), [palette])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh>
      <sphereGeometry args={[R, 96, 96]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  )
}

function EarthSphere() {
  const map = useTexture(EARTH_URL)
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
  }, [map])
  return (
    <mesh>
      <sphereGeometry args={[R, 96, 96]} />
      <meshStandardMaterial map={map} roughness={0.8} metalness={0} />
    </mesh>
  )
}

// If the Earth texture fails to load, fall back to the drawn map instead of crashing the canvas.
class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function Atmosphere() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { c: { value: new THREE.Color('#5bd6ff') } },
        vertexShader: `varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 c; varying vec3 n; void main(){ float i = pow(max(0.0, -dot(n, vec3(0.0, 0.0, 1.0))), 1.5) * 1.6; gl_FragColor = vec4(c, i); }`,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  return (
    <mesh scale={1.14}>
      <sphereGeometry args={[R, 64, 64]} />
      <primitive object={mat} attach="material" />
    </mesh>
  )
}

function RouteLines({ flights, color, opacity }: { flights: SimFlight[]; color: string; opacity: number }) {
  const geo = useMemo(() => {
    const seen = new Set<string>()
    const pos: number[] = []
    for (const f of flights) {
      const key = f.from.iata + f.to.iata
      if (seen.has(key)) continue
      seen.add(key)
      let prev = pointAt(f, 0)
      for (let i = 1; i <= 40; i++) {
        const p = pointAt(f, i / 40)
        pos.push(prev[0] * R, prev[1] * R, prev[2] * R, p[0] * R, p[1] * R, p[2] * R)
        prev = p
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [flights])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </lineSegments>
  )
}

function AirportDots() {
  return (
    <>
      {airports.map((a) => {
        const [x, y, z] = toXYZ(a.lat, a.lng)
        return (
          <mesh key={a.iata} position={[x * R * 1.004, y * R * 1.004, z * R * 1.004]}>
            <sphereGeometry args={[0.014, 12, 12]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.75} />
          </mesh>
        )
      })}
    </>
  )
}

// One draw call per mesh for every demo aircraft (plane + outline). Positions come from each flight's route.
function Aircraft({ flights, selectedId, onSelect }: { flights: SimFlight[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const fillRef = useRef<THREE.InstancedMesh>(null)
  const outlineRef = useRef<THREE.InstancedMesh>(null)
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), c: new THREE.Color() }),
    [],
  )

  useEffect(() => {
    const fill = fillRef.current
    const outline = outlineRef.current
    if (!fill || !outline) return
    outline.instanceMatrix = fill.instanceMatrix // one set of positions drives both meshes
    flights.forEach((f, i) => fill.setColorAt(i, tmp.c.set(statusColor[f.status])))
    if (fill.instanceColor) fill.instanceColor.needsUpdate = true
  }, [flights, tmp])

  useFrame(({ camera }) => {
    const mesh = fillRef.current
    if (!mesh) return
    const now = Date.now()
    const size = planeScale(camera.position.length())
    const { m, p, x, y, z } = tmp
    flights.forEach((f, i) => {
      const t = progress(f, now)
      const dt = t >= 0.996 ? -0.004 : 0.004
      const a = pointAt(f, t)
      const b = pointAt(f, t + dt)
      p.set(a[0] * R, a[1] * R, a[2] * R)
      y.set((b[0] - a[0]) * Math.sign(dt), (b[1] - a[1]) * Math.sign(dt), (b[2] - a[2]) * Math.sign(dt)).normalize()
      z.copy(p).normalize()
      x.crossVectors(y, z).normalize()
      z.crossVectors(x, y)
      const k = size * (f.id === selectedId ? 2.2 : 1)
      x.multiplyScalar(k)
      y.multiplyScalar(k)
      z.multiplyScalar(k)
      m.makeBasis(x, y, z).setPosition(p)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group key={flights.length}>
      <instancedMesh ref={outlineRef} args={[planeOutline, outlineMaterial, flights.length]} frustumCulled={false} raycast={() => null} />
      <instancedMesh
        ref={fillRef}
        args={[planeFill, undefined, flights.length]}
        frustumCulled={false}
        onClick={(e) => {
          e.stopPropagation()
          if (e.instanceId !== undefined) onSelect(flights[e.instanceId].id)
        }}
      >
        <meshBasicMaterial toneMapped={false} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  )
}

export interface CameraFocus {
  key: string // a new key triggers a new fly-to
  lat: number
  lng: number
  distance?: number // camera distance from the globe centre (globe radius is 2)
}

// Smoothly turns the globe to face a point (a selected aircraft, or the middle of a route).
// Dragging the globe cancels the move, so the user is never fought.
function CameraRig({ focus }: { focus: CameraFocus | null }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const goal = useRef<{ dir: THREE.Vector3; dist: number } | null>(null)
  const lastKey = useRef<string | null>(null)

  useEffect(() => {
    if (!focus) {
      lastKey.current = null
      return
    }
    if (focus.key === lastKey.current) return
    lastKey.current = focus.key
    const [x, y, z] = toXYZ(focus.lat, focus.lng)
    goal.current = {
      dir: new THREE.Vector3(x, y, z).normalize(),
      dist: focus.distance ?? THREE.MathUtils.clamp(camera.position.length(), 4.4, 6.5),
    }
  }, [focus, camera])

  useEffect(() => {
    const c = controls as unknown as {
      addEventListener?: (type: string, fn: () => void) => void
      removeEventListener?: (type: string, fn: () => void) => void
    } | null
    if (!c?.addEventListener) return
    const cancel = () => {
      goal.current = null
    }
    c.addEventListener('start', cancel)
    return () => c.removeEventListener?.('start', cancel)
  }, [controls])

  useFrame(() => {
    const g = goal.current
    if (!g) return
    const from = camera.position.clone().normalize()
    const angle = from.angleTo(g.dir)
    const len = camera.position.length()
    if (angle < 0.004 && Math.abs(len - g.dist) < 0.02) {
      goal.current = null
      return
    }
    if (angle >= 0.004) {
      const q = new THREE.Quaternion().setFromUnitVectors(from, g.dir)
      camera.position.applyQuaternion(new THREE.Quaternion().slerp(q, 0.08))
    }
    camera.position.setLength(len + (g.dist - len) * 0.08)
  })

  return null
}

interface FlightGlobeProps {
  flights: SimFlight[]
  skin: GlobeSkin
  selected: SimFlight | null
  onSelect: (id: string | null) => void
  autoRotateSpeed: number
  showAtmosphere: boolean
  paused?: boolean
  className?: string
  live?: { aircraft: LiveAircraft[]; time: number; selectedId: string | null }
  focus?: CameraFocus | null
}

export default function FlightGlobe({ flights, skin, selected, onSelect, autoRotateSpeed, showAtmosphere, paused = false, className, live, focus = null }: FlightGlobeProps) {
  return (
    <div className={cn('relative h-full w-full', className)}>
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 45, near: 0.1, far: 100, position: [0, 0, 6.5] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onPointerMissed={() => onSelect(null)}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[8, 4, 8]} intensity={1.5} />

        <Suspense fallback={null}>
          {skin === 'earth' ? (
            <Boundary fallback={<MapSphere palette="map" />}>
              <EarthSphere />
            </Boundary>
          ) : (
            <MapSphere palette={skin} />
          )}
        </Suspense>

        {showAtmosphere && <Atmosphere />}
        {skin === 'routes' && <RouteLines flights={flights} color="#5bd6ff" opacity={0.35} />}
        {selected && <RouteLines flights={[selected]} color="#ffb020" opacity={1} />}
        <AirportDots />
        <Aircraft flights={flights} selectedId={selected?.id ?? null} onSelect={onSelect} />
        {live && <LiveAircraftLayer aircraft={live.aircraft} time={live.time} selectedId={live.selectedId} onSelect={onSelect} />}

        <CameraRig focus={focus} />
        <OrbitControls
          makeDefault
          enablePan={false}
          minDistance={3.2}
          maxDistance={12}
          rotateSpeed={0.5}
          enableDamping
          dampingFactor={0.1}
          autoRotate={autoRotateSpeed > 0 && !paused && !selected}
          autoRotateSpeed={autoRotateSpeed * 2}
        />
      </Canvas>
    </div>
  )
}