import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import Starfield from '@/components/Starfield'
import { airportMarkers } from '@/lib/globe-markers'
import { defaultFilters, type Filters, type FlightStatus, type GlobeMode } from '@/lib/types'
import type { Globe3DConfig } from '@/components/ui/3d-globe'

// three.js is large, so it loads only when the dashboard opens (keeps the landing page fast).
const Globe3D = lazy(() => import('@/components/ui/3d-globe'))

const globeConfig: Globe3DConfig = { autoRotateSpeed: 0.3, bumpScale: 5, enableZoom: true, minDistance: 4.5, maxDistance: 14 }

const modes: { id: GlobeMode; label: string }[] = [
  { id: 'globe3d', label: 'Real 3D globe' },
  { id: 'routes', label: 'Route globe' },
  { id: 'flat', label: 'Map globe' },
]
const statuses: (FlightStatus | 'all')[] = ['all', 'scheduled', 'airborne', 'landed', 'delayed', 'cancelled']
const field = 'w-full rounded-lg border border-line bg-night px-3 py-2 text-sm placeholder:text-mist/60'

export default function Dashboard() {
  const [mode, setMode] = useState<GlobeMode>('globe3d')
  const [f, setF] = useState<Filters>(defaultFilters)
  const [selected, setSelected] = useState<string | null>(null)
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }))

  return (
    <div className="relative flex h-full flex-col bg-night">
      <Starfield />
      <header className="relative z-10 flex items-center justify-between border-b border-line bg-deep/80 px-4 py-3 backdrop-blur">
        <Link to="/" className="font-display text-lg font-bold">AEROVIEW</Link>
        <div role="radiogroup" aria-label="Globe style" className="flex gap-1 rounded-full border border-line p-1">
          {modes.map((m) => (
            <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}
              className={`rounded-full px-3 py-1.5 text-xs sm:text-sm ${mode === m.id ? 'bg-amber font-semibold text-night' : 'text-mist hover:text-white'}`}>
              {m.label}
            </button>
          ))}
        </div>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="w-full shrink-0 space-y-3 overflow-y-auto border-b border-line bg-deep/80 p-4 backdrop-blur lg:w-80 lg:border-b-0 lg:border-r">
          <h2 className="font-display font-bold">Find flights</h2>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            <input className={field} placeholder="From (e.g. Mumbai)" value={f.from} onChange={(e) => set('from', e.target.value)} aria-label="From" />
            <input className={field} placeholder="To (e.g. Tokyo)" value={f.to} onChange={(e) => set('to', e.target.value)} aria-label="To" />
          </div>
          <input className={field} placeholder="Flight number (e.g. AI306)" value={f.query} onChange={(e) => set('query', e.target.value)} aria-label="Flight number" />
          <select className={field} value={f.airline} onChange={(e) => set('airline', e.target.value)} aria-label="Airline">
            <option value="all">All airlines</option>
          </select>
          <select className={field} value={f.status} onChange={(e) => set('status', e.target.value as Filters['status'])} aria-label="Status">
            {statuses.map((s) => <option key={s} value={s}>{s === 'all' ? 'Any status' : s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
          <button onClick={() => setF(defaultFilters)} className="text-sm text-signal hover:underline">Clear filters</button>
          <p className="border-t border-line pt-3 text-xs text-mist">Showing all flights worldwide. Add a route or airline to narrow it down.</p>
        </aside>

        <main className="relative min-h-[50vh] flex-1">
          {mode === 'globe3d' ? (
            <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-mist">Loading globe…</div>}>
              <Globe3D
                className="absolute inset-0 h-full w-full"
                markers={airportMarkers}
                config={globeConfig}
                onMarkerClick={(marker) => setSelected(marker.label ?? null)}
              />
            </Suspense>
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div>
                <p className="font-display text-xl font-bold">{modes.find((m) => m.id === mode)!.label}</p>
                <p className="mt-2 text-sm text-mist">This globe style arrives in a later phase.</p>
              </div>
            </div>
          )}
        </main>

        <aside className="hidden w-80 shrink-0 border-l border-line bg-deep/80 p-4 backdrop-blur xl:block">
          <h2 className="font-display font-bold">Flight details</h2>
          <p className="mt-2 text-sm text-mist">
            {selected ? `Selected: ${selected}` : 'Select an aircraft on the globe to see its status, route and live telemetry.'}
          </p>
        </aside>
      </div>
    </div>
  )
}