import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  GlassButton,
  GlassCard,
  GlassInput,
  GlassMenu,
  GlassNav,
  GlassSegmented,
  GlassSheet,
  GlassSlider,
  GlassSwitch,
} from '@zakisheriff/liquid-glass'
import AeroLogo from '@/components/AeroLogo'
import Starfield from '@/components/Starfield'
import { createFlights, filterFlights, statusColor, telemetry } from '@/lib/flights'
import { defaultFilters, type Filters, type FlightStatus, type GlobeMode } from '@/lib/types'
import type { GlobeSkin } from '@/components/FlightGlobe'

// three.js is large, so it loads only when the dashboard opens (keeps the landing page fast).
const FlightGlobe = lazy(() => import('@/components/FlightGlobe'))

const modes: { id: GlobeMode; label: string; skin: GlobeSkin }[] = [
  { id: 'globe3d', label: 'Real 3D', skin: 'earth' },
  { id: 'routes', label: 'Routes', skin: 'routes' },
  { id: 'flat', label: 'Map', skin: 'map' },
]
const statuses: (FlightStatus | 'all')[] = ['all', 'scheduled', 'airborne', 'landed', 'delayed', 'cancelled']

const statusLabel = (s: FlightStatus | 'all') =>
  s === 'all' ? 'Any status' : s[0].toUpperCase() + s.slice(1)

const formatEta = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`

const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
)

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

const PlaneIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
    <path d="M12 3l2 7 7 3v2l-7-1-1 4 2 1v1l-3-.5L9 20v-1l2-1-1-4-7 1v-2l7-3z" />
  </svg>
)

const SlidersIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
    <path d="M4 7h16M4 17h16M9 7v0M15 17v0" strokeLinecap="round" />
    <circle cx="9" cy="7" r="2" fill="currentColor" />
    <circle cx="15" cy="17" r="2" fill="currentColor" />
  </svg>
)

const FilterIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
    <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
  </svg>
)

export default function Dashboard() {
  const navigate = useNavigate()
  const [modeIndex, setModeIndex] = useState(0)
  const [navTab, setNavTab] = useState(0)
  const [f, setF] = useState<Filters>(defaultFilters)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetView, setSheetView] = useState<'search' | 'details' | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const [autoRotate, setAutoRotate] = useState(true)
  const [rotateSpeed, setRotateSpeed] = useState(0.3)
  const [showAtmosphere, setShowAtmosphere] = useState(true)

  const mode = modes[modeIndex]
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }))

  // Demo flights (replaced by live data in Phase 3).
  const allFlights = useMemo(() => createFlights(), [])
  const visible = useMemo(() => filterFlights(allFlights, f), [allFlights, f])
  const selected = useMemo(() => allFlights.find((x) => x.id === selectedId) ?? null, [allFlights, selectedId])
  const filtersActive = f.from !== '' || f.to !== '' || f.query !== '' || f.status !== 'all' || f.airline !== 'all'

  // Telemetry refreshes once a second while a flight is selected (the globe itself animates every frame).
  useEffect(() => {
    if (!selected) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [selected])
  const tel = selected ? telemetry(selected, now) : null

  const resetAll = () => {
    setF(defaultFilters)
    setSelectedId(null)
  }

  const handleSelect = (id: string | null) => {
    setSelectedId(id)
    if (id && window.innerWidth < 1280) {
      setSheetView('details')
      setNavTab(2)
    }
  }

  const handleNavChange = (idx: number) => {
    setNavTab(idx)
    if (idx === 0) setSheetView(null)
    if (idx === 1) setSheetView('search')
    if (idx === 2) setSheetView('details')
  }

  const filterControls = (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">Find flights</h2>
        <GlassMenu
          aria-label="Filter by flight status"
          size="sm"
          icon={<FilterIcon />}
          items={statuses.map((s) => ({
            label: statusLabel(s),
            checked: f.status === s,
            onSelect: () => set('status', s),
          }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        <GlassInput
          type="search"
          intensity={4}
          placeholder="From (e.g. Mumbai)"
          value={f.from}
          onChange={(e) => set('from', e.target.value)}
          onClear={() => set('from', '')}
          aria-label="From"
        />
        <GlassInput
          type="search"
          intensity={4}
          placeholder="To (e.g. Tokyo)"
          value={f.to}
          onChange={(e) => set('to', e.target.value)}
          onClear={() => set('to', '')}
          aria-label="To"
        />
      </div>

      <GlassInput
        type="search"
        intensity={4}
        placeholder="Flight number (e.g. AI306)"
        value={f.query}
        onChange={(e) => set('query', e.target.value)}
        onClear={() => set('query', '')}
        aria-label="Flight number"
      />

      <div className="flex items-center justify-between text-xs text-mist">
        <span>
          Status: <strong className="text-foreground">{statusLabel(f.status)}</strong>
        </span>
        <GlassButton variant="clear" size="sm" onClick={resetAll}>
          Clear
        </GlassButton>
      </div>

      <div className="border-t border-white/10 pt-3">
        <p className="mb-2 text-xs text-mist">
          {visible.length} of {allFlights.length} flights <span className="text-mist/60">(demo data)</span>
        </p>
        {filtersActive && (
          <div className="space-y-1.5">
            {visible.slice(0, 6).map((x) => (
              <button
                key={x.id}
                onClick={() => handleSelect(x.id)}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10"
              >
                <span className="font-semibold text-foreground">{x.callsign}</span>
                <span className="text-mist">
                  {x.from.iata} → {x.to.iata}
                </span>
                <span className="h-2 w-2 rounded-full" style={{ background: statusColor[x.status] }} />
              </button>
            ))}
            {visible.length === 0 && <p className="text-xs text-mist">No flights match these filters.</p>}
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground/90">Auto-rotate</span>
          <GlassSwitch checked={autoRotate} onChange={setAutoRotate} tint="#ffb020" aria-label="Auto-rotate globe" />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground/90">Atmosphere glow</span>
          <GlassSwitch checked={showAtmosphere} onChange={setShowAtmosphere} tint="#5bd6ff" aria-label="Atmosphere glow" />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-mist">
            <span>Spin speed</span>
            <span>{autoRotate ? `${rotateSpeed.toFixed(1)}×` : 'Paused'}</span>
          </div>
          <GlassSlider
            min={0}
            max={2}
            step={0.1}
            value={rotateSpeed}
            onChange={setRotateSpeed}
            tint="#ffb020"
            aria-label="Globe rotation speed"
          />
        </div>
      </div>
    </div>
  )

  const detailsContent = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">Flight details</h2>
        {selected && (
          <GlassButton variant="clear" size="sm" onClick={() => setSelectedId(null)}>
            Clear
          </GlassButton>
        )}
      </div>
      {selected && tel ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-bold text-foreground">{selected.callsign}</p>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-medium text-black"
                style={{ background: statusColor[selected.status] }}
              >
                {statusLabel(selected.status)}
              </span>
            </div>
            <p className="text-xs text-mist">{selected.airlineName}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between text-sm">
              <span>
                <strong className="text-foreground">{selected.from.iata}</strong>
                <span className="block text-xs text-mist">{selected.from.city}</span>
              </span>
              <span className="text-mist">→</span>
              <span className="text-right">
                <strong className="text-foreground">{selected.to.iata}</strong>
                <span className="block text-xs text-mist">{selected.to.city}</span>
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(tel.t * 100)}%` }} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            {[
              ['Altitude', `${tel.altitudeFt.toLocaleString()} ft`],
              ['Speed', `${tel.speedKts} kt`],
              ['Heading', `${Math.round(tel.heading)}°`],
              ['ETA', tel.t >= 1 ? 'Arrived' : formatEta(tel.etaMin)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <dt className="text-xs text-mist">{k}</dt>
                <dd className="font-semibold text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-mist">
            {tel.lat.toFixed(2)}°, {tel.lng.toFixed(2)}° · Demo data, sped up. Live feeds arrive in Phase 3.
          </p>
        </div>
      ) : (
        <p className="text-sm text-mist">
          Tap an aircraft on the globe, or search for a route, to see its status, position and telemetry.
        </p>
      )}
    </div>
  )

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-night">
      <Starfield />

      {/* Floating corner controls + centered map-mode toggle */}
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-2 px-3 pt-3 sm:px-4">
        <GlassButton
          variant="glass"
          size="sm"
          onClick={() => navigate('/')}
          className="pointer-events-auto shrink-0"
          aria-label="AEROVIEW home"
        >
          <AeroLogo compactOnMobile />
        </GlassButton>

        <div className="pointer-events-auto min-w-0">
          <GlassSegmented
            size="sm"
            options={modes.map((m) => m.label)}
            value={modeIndex}
            onChange={setModeIndex}
            aria-label="Globe style"
          />
        </div>

        <div className="pointer-events-auto shrink-0">
          <GlassMenu
            aria-label="Filter and display options"
            size="sm"
            icon={<SlidersIcon />}
            items={[
              {
                label: 'Find flights & filters',
                onSelect: () => {
                  setSheetView('search')
                  setNavTab(1)
                },
              },
              { label: 'Auto-rotate globe', checked: autoRotate, onSelect: () => setAutoRotate((v) => !v) },
              { label: 'Atmosphere glow', checked: showAtmosphere, onSelect: () => setShowAtmosphere((v) => !v) },
              { label: 'Reset filters', onSelect: resetAll },
              { label: 'Back to Home', onSelect: () => navigate('/') },
            ]}
          />
        </div>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-0 flex-1 gap-3 p-3 sm:p-4">
        <aside className="hidden w-80 shrink-0 lg:block">
          <GlassCard variant="regular" intensity={5} radius="26px" padding="18px" className="h-full overflow-y-auto">
            {filterControls}
          </GlassCard>
        </aside>

        <main className="relative min-h-[50vh] flex-1">
          <Suspense
            fallback={<div className="absolute inset-0 grid place-items-center text-sm text-mist">Loading globe…</div>}
          >
            <FlightGlobe
              className="absolute inset-0"
              flights={visible}
              skin={mode.skin}
              selected={selected}
              onSelect={handleSelect}
              autoRotateSpeed={autoRotate ? rotateSpeed : 0}
              showAtmosphere={showAtmosphere}
            />
          </Suspense>
        </main>

        <aside className="hidden w-80 shrink-0 xl:block">
          <GlassCard variant="regular" intensity={5} radius="26px" padding="18px" className="h-full overflow-y-auto">
            {detailsContent}
          </GlassCard>
        </aside>
      </div>

      {/* Floating iOS 26 Tab Bar */}
      <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-30 flex justify-center px-3 pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="pointer-events-auto max-w-[calc(100vw-1.5rem)]">
          <GlassNav
            activeIndex={navTab}
            onChange={handleNavChange}
            aria-label="Dashboard navigation"
            items={[
              { label: 'Globe', icon: <GlobeIcon /> },
              { label: 'Search', icon: <SearchIcon /> },
              { label: 'Details', icon: <PlaneIcon /> },
            ]}
          />
        </div>
      </div>

      {/* Interactive Glass Sheet for mobile/tablet Search & Details */}
      <GlassSheet
        open={sheetView !== null}
        onClose={() => {
          setSheetView(null)
          setNavTab(0)
        }}
        detents={['medium', 'large']}
        aria-label={sheetView === 'search' ? 'Flight search and controls' : 'Flight details'}
      >
        <div className="p-4 pb-8">{sheetView === 'search' ? filterControls : detailsContent}</div>
      </GlassSheet>
    </div>
  )
}