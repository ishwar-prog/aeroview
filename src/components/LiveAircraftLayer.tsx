import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { prepare, type LiveAircraft } from '@/lib/live'
import { outlineMaterial, planeFill, planeOutline, planeScale } from './planeGeometry'

const R = 2
const MAX = 20000
const PLANE_COLOR = '#ffa07a'

interface Props {
  aircraft: LiveAircraft[]
  time: number // unix seconds the snapshot positions are valid for
  selectedId: string | null
  onSelect: (id: string) => void
}

// All live aircraft in two instanced meshes (the plane and its dark outline share one set of positions).
// Each frame, every plane is moved forward along its heading from the snapshot position, so thousands of
// aircraft glide smoothly between 2-minute data updates.
export default function LiveAircraftLayer({ aircraft, time, selectedId, onSelect }: Props) {
  const fillRef = useRef<THREE.InstancedMesh>(null)
  const outlineRef = useRef<THREE.InstancedMesh>(null)
  const prep = useMemo(() => prepare(aircraft.slice(0, MAX)), [aircraft])
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() }),
    [],
  )
  const selectedIndex = useMemo(() => (selectedId ? aircraft.findIndex((a) => a.id === selectedId) : -1), [aircraft, selectedId])

  useEffect(() => {
    const fill = fillRef.current
    const outline = outlineRef.current
    if (!fill || !outline) return
    outline.instanceMatrix = fill.instanceMatrix // one set of positions drives both meshes
    // Picking uses a fixed bounding sphere around the globe; the auto-computed one goes stale as planes move.
    fill.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.3)
  }, [])

  useFrame(({ camera }) => {
    const mesh = fillRef.current
    const outline = outlineRef.current
    if (!mesh || !outline) return
    const dt = Math.min(Math.max(Date.now() / 1000 - time, 0), 900)
    const size = planeScale(camera.position.length())
    const { n, p, d, lift, w } = prep
    const { m, p: pos, x, y, z } = tmp
    mesh.count = n
    outline.count = n
    for (let i = 0; i < n; i++) {
      const i3 = i * 3
      const th = w[i] * dt
      const c = Math.cos(th)
      const s = Math.sin(th)
      const px = p[i3] * c + d[i3] * s
      const py = p[i3 + 1] * c + d[i3 + 1] * s
      const pz = p[i3 + 2] * c + d[i3 + 2] * s
      const r = R * lift[i]
      pos.set(px * r, py * r, pz * r)
      y.set(-p[i3] * s + d[i3] * c, -p[i3 + 1] * s + d[i3 + 1] * c, -p[i3 + 2] * s + d[i3 + 2] * c)
      z.set(px, py, pz)
      x.crossVectors(y, z).normalize()
      z.crossVectors(x, y)
      const k = size * (i === selectedIndex ? 2.4 : 1)
      x.multiplyScalar(k)
      y.multiplyScalar(k)
      z.multiplyScalar(k)
      m.makeBasis(x, y, z).setPosition(pos)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={outlineRef} args={[planeOutline, outlineMaterial, MAX]} frustumCulled={false} raycast={() => null} />
      <instancedMesh
        ref={fillRef}
        args={[planeFill, undefined, MAX]}
        frustumCulled={false}
        onClick={(e) => {
          e.stopPropagation()
          if (e.instanceId !== undefined && aircraft[e.instanceId]) onSelect(aircraft[e.instanceId].id)
        }}
      >
        <meshBasicMaterial color={PLANE_COLOR} side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
    </>
  )
}