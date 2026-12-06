import { lazy, Suspense, useMemo, useState } from 'react'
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
import Starfield from '@/components/Starfield'
import { airportMarkers } from '@/lib/globe-markers'
import { defaultFilters, type Filters, type FlightStatus, type GlobeMode } from '@/lib/types'
import type { Globe3DConfig, GlobeMarker } from '@/components/ui/3d-globe'

// three.js is large, so it loads only when the dashboard opens (keeps the landing page fast).
const Globe3D = lazy(() => import('@/components/ui/3d-globe'))

const modes: { id: GlobeMode; label: string }[] = [
  { id: 'globe3d', label: 'Real 3D' },
  { id: 'routes', label: 'Routes' },
  { id: 'flat', label: 'Map' },
]
const statuses: (FlightStatus | 'all')[] = ['all', 'scheduled', 'airborne', 'landed', 'delayed', 'cancelled']

const statusLabel = (s: FlightStatus | 'all') =>
  s === 'all' ? 'Any status' : s[0].toUpperCase() + s.slice(1)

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
  const [selected, setSelected] = useState<GlobeMarker | null>(null)
  const [sheetView, setSheetView] = useState<'search' | 'details' | null>(null)

  const [autoRotate, setAutoRotate] = useState(true)
  const [rotateSpeed, setRotateSpeed] = useState(0.3)
  const [showAtmosphere, setShowAtmosphere] = useState(true)

  const mode = modes[modeIndex].id
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }))

  const globeConfig = useMemo<Globe3DConfig>(
    () => ({
      autoRotateSpeed: autoRotate ? rotateSpeed : 0,
      bumpScale: 5,
      enableZoom: true,
      minDistance: 4.5,
      maxDistance: 14,
      showAtmosphere,
      atmosphereColor: '#5bd6ff',
      atmosphereIntensity: 0.65,
      atmosphereBlur: 2.5,
    }),
    [autoRotate, rotateSpeed, showAtmosphere],
  )

  const resetAll = () => {
    setF(defaultFilters)
    setSelected(null)
  }

  const handleMarkerClick = (marker: GlobeMarker) => {
    setSelected(marker)
    if (window.innerWidth < 1280) {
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
        <span>Status: <strong className="text-foreground">{statusLabel(f.status)}</strong></span>
        <GlassButton variant="clear" size="sm" onClick={resetAll}>
          Clear
        </GlassButton>
      </div>

      <div className="space-y-3 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground/90">Auto-rotate</span>
          <GlassSwitch
            checked={autoRotate}
            onChange={setAutoRotate}
            tint="#ffb020"
            aria-label="Auto-rotate globe"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-foreground/90">Atmosphere glow</span>
          <GlassSwitch
            checked={showAtmosphere}
            onChange={setShowAtmosphere}
            tint="#5bd6ff"
            aria-label="Atmosphere glow"
          />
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

      <p className="border-t border-white/10 pt-3 text-xs text-mist">
        Showing global hubs. Tap any aircraft marker on the globe to inspect coordinates.
      </p>
    </div>
  )

  const detailsContent = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">Flight & hub details</h2>
        {selected && (
          <GlassButton variant="clear" size="sm" onClick={() => setSelected(null)}>
            Clear
          </GlassButton>
        )}
      </div>
      {selected ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
            <img src={selected.src} alt={selected.label ?? 'Hub'} className="h-9 w-9 rounded-full" />
            <div>
              <p className="font-display text-sm font-semibold text-foreground">{selected.label}</p>
              <p className="text-xs text-mist">
                {selected.lat.toFixed(2)}°, {selected.lng.toFixed(2)}°
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-mist">
            Live aircraft telemetry and route arcs connect here in Phase 3. Use the search panel to pre-filter routes.
          </p>
        </div>
      ) : (
        <p className="text-sm text-mist">
          Select an aircraft marker on the globe to see its hub coordinates, route, and telemetry.
        </p>
      )}
    </div>
  )

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-night">
      <Starfield />

      {/* Floating Apple Liquid Glass Header */}
      <header className="relative z-20 px-3 pt-3 sm:px-4">
        <GlassCard
          variant="clear"
          intensity={5}
          radius="9999px"
          padding="8px 14px"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <GlassButton variant="clear" size="sm" onClick={() => navigate('/')}>
            <span className="font-display text-base font-bold tracking-tight">AEROVIEW</span>
          </GlassButton>

          <GlassSegmented
            size="sm"
            options={modes.map((m) => m.label)}
            value={modeIndex}
            onChange={setModeIndex}
            aria-label="Globe style"
          />

          <GlassMenu
            aria-label="Dashboard options"
            size="sm"
            icon={<SlidersIcon />}
            items={[
              {
                label: 'Auto-rotate globe',
                checked: autoRotate,
                onSelect: () => setAutoRotate((v) => !v),
              },
              {
                label: 'Atmosphere glow',
                checked: showAtmosphere,
                onSelect: () => setShowAtmosphere((v) => !v),
              },
              {
                label: 'Reset filters',
                onSelect: resetAll,
              },
              {
                label: 'Back to Home',
                onSelect: () => navigate('/'),
              },
            ]}
          />
        </GlassCard>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-0 flex-1 gap-3 p-3 sm:p-4">
        <aside className="hidden w-80 shrink-0 lg:block">
          <GlassCard
            variant="regular"
            intensity={5}
            radius="26px"
            padding="18px"
            className="h-full overflow-y-auto"
          >
            {filterControls}
          </GlassCard>
        </aside>

        <main className="relative min-h-[50vh] flex-1">
          {mode === 'globe3d' ? (
            <Suspense
              fallback={
                <div className="absolute inset-0 grid place-items-center text-sm text-mist">
                  Loading globe…
                </div>
              }
            >
              <Globe3D
                className="absolute inset-0 h-full w-full"
                markers={airportMarkers}
                config={globeConfig}
                onMarkerClick={handleMarkerClick}
              />
            </Suspense>
          ) : (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <GlassCard variant="regular" intensity={5} radius="28px" padding="28px" className="max-w-sm">
                <p className="font-display text-xl font-bold">{modes[modeIndex].label}</p>
                <p className="mt-2 text-sm text-mist">This globe style arrives in a later phase.</p>
                <div className="mt-4">
                  <GlassButton variant="tinted" tint="#ffb020" size="sm" onClick={() => setModeIndex(0)}>
                    Switch to Real 3D
                  </GlassButton>
                </div>
              </GlassCard>
            </div>
          )}
        </main>

        <aside className="hidden w-80 shrink-0 xl:block">
          <GlassCard
            variant="regular"
            intensity={5}
            radius="26px"
            padding="18px"
            className="h-full overflow-y-auto"
          >
            {detailsContent}
          </GlassCard>
        </aside>
      </div>

      {/* Floating iOS 26 Tab Bar */}
      <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-30 flex justify-center px-4 lg:hidden">
        <div className="pointer-events-auto">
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
        <div className="p-4 pb-8">
          {sheetView === 'search' ? filterControls : detailsContent}
        </div>
      </GlassSheet>
    </div>
  )
}
