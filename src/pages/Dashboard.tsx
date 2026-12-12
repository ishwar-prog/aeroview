import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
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
import Picker from '@/components/Picker'
import AeroLogo from '@/components/AeroLogo'
import FlightDetails from '@/components/FlightDetails'
import { FavouritesPanel, SaveRow } from '@/components/Favourites'
import Starfield from '@/components/Starfield'
import {
  airlineByIata,
  airlineByIcao,
  airlineFromCallsign,
  callsignPrefix,
  searchAirlines,
  type Airline,
} from '@/lib/airlines'
import { airportLabel, routeArc, searchAirports, useAirports, type AirportRecord } from '@/lib/airports'
import { createFlights, filterFlights, statusColor, telemetry } from '@/lib/flights'
import { clock, statusLabel, titleCase } from '@/lib/format'
import { slerp, toLatLng } from '@/lib/geo'
import { extrapolate, filterLive, useFlightInfo, useLiveAircraft, type InfoState } from '@/lib/live'
import { makeFavFlight, useFavourites, type FavFlight, type FavRoute } from '@/lib/favourites'
import { useSmoothNavigate } from '@/lib/navigation'
import { usePreferences } from '@/lib/preferences'
import { flightProgress } from '@/lib/progress'
import { routeStatus, useRouteFlights, type RouteFlight } from '@/lib/route'
import { defaultFilters, type Filters, type FlightStatus, type GlobeMode } from '@/lib/types'
import type { CameraFocus, GlobeSkin } from '@/components/FlightGlobe'

// three.js is large, so it loads only when the dashboard opens (keeps the landing page fast).
const FlightGlobe = lazy(() => import('@/components/FlightGlobe'))

const modes: { id: GlobeMode; label: string; skin: GlobeSkin }[] = [
  { id: 'globe3d', label: 'Real 3D', skin: 'earth' },
  { id: 'routes', label: 'Routes', skin: 'routes' },
  { id: 'flat', label: 'Map', skin: 'map' },
]
const statuses: (FlightStatus | 'all')[] = ['all', 'scheduled', 'airborne', 'landed', 'delayed', 'cancelled']

const routeKey = (r: RouteFlight) => `${r.flightIata ?? r.callsign}|${r.from.scheduled}`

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
  const navigate = useSmoothNavigate()
  const [navTab, setNavTab] = useState(0)
  const [f, setF] = useState<Filters>(defaultFilters)
  const [fromAp, setFromAp] = useState<AirportRecord | null>(null)
  const [toAp, setToAp] = useState<AirportRecord | null>(null)
  const [airline, setAirline] = useState<Airline | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedRouteKey, setSelectedRouteKey] = useState<string | null>(null)
  const [sheetView, setSheetView] = useState<'search' | 'details' | null>(null)
  const [now, setNow] = useState(() => Date.now())

  // Globe style, rotation and glow are remembered between visits.
  const { prefs, update } = usePreferences()
  const modeIndex = prefs.mode
  const autoRotate = prefs.autoRotate
  const rotateSpeed = prefs.rotateSpeed
  const showAtmosphere = prefs.atmosphere
  const setModeIndex = (mode: number) => update({ mode })
  const setRotateSpeed = (v: number) => update({ rotateSpeed: v })
  const setAutoRotate = (v: boolean | ((p: boolean) => boolean)) => update({ autoRotate: typeof v === 'function' ? v(prefs.autoRotate) : v })
  const setShowAtmosphere = (v: boolean | ((p: boolean) => boolean)) => update({ atmosphere: typeof v === 'function' ? v(prefs.atmosphere) : v })
  const fav = useFavourites()

  const mode = modes[modeIndex]
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }))

  // ---- data sources -------------------------------------------------------
  // Live data from our server; if it is unreachable we fall back to the demo simulation.
  const live = useLiveAircraft()
  const isLive = live.status === 'live' && live.snapshot !== null
  const isDemo = live.status === 'offline'
  const airports = useAirports()

  // Route search: every flight between the chosen airports today (schedule data, cached on the server).
  const routeActive = Boolean(fromAp || toAp)
  const route = useRouteFlights(isLive && fromAp ? fromAp.iata : null, isLive && toAp ? toAp.iata : null)
  const routeAll = useMemo(() => (route.kind === 'ok' ? route.flights : []), [route])

  const airlineMatches = (callsign: string | null, name: string | null) =>
    !airline || callsignPrefix(callsign) === airline.icao || (name !== null && name === airline.name)

  const routeShown = useMemo(
    () => routeAll.filter((r) => airlineMatches(r.callsign, r.airline) && (f.status === 'all' || routeStatus(r) === f.status)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routeAll, airline, f.status],
  )

  // ---- what is drawn on the globe ----------------------------------------
  const allFlights = useMemo(() => createFlights(), [])
  const demoVisible = useMemo(() => {
    if (!isDemo) return []
    const base = filterFlights(allFlights, { ...f, from: fromAp?.iata ?? '', to: toAp?.iata ?? '', airline: 'all' })
    return airline ? base.filter((x) => airlineByIata(x.airline)?.icao === airline.icao) : base
  }, [isDemo, allFlights, f, fromAp, toAp, airline])

  const liveAll = live.snapshot?.aircraft
  const routeCallsigns = useMemo(
    () => (routeActive && route.kind === 'ok' ? new Set(routeShown.map((r) => r.callsign).filter(Boolean)) : null),
    [routeActive, route.kind, routeShown],
  )
  const liveVisible = useMemo(() => {
    if (!liveAll) return []
    const base = filterLive(liveAll, f.query)
    return base.filter((a) => (!routeCallsigns || routeCallsigns.has(a.callsign)) && (!airline || callsignPrefix(a.callsign) === airline.icao))
  }, [liveAll, f.query, routeCallsigns, airline])

  // ---- selection ----------------------------------------------------------
  const demoSelected = useMemo(() => (isDemo ? allFlights.find((x) => x.id === selectedId) ?? null : null), [isDemo, allFlights, selectedId])
  const liveSelected = useMemo(() => (liveAll ? liveAll.find((a) => a.id === selectedId) ?? null : null), [liveAll, selectedId])
  const selectedRoute = useMemo(() => routeAll.find((r) => routeKey(r) === selectedRouteKey) ?? null, [routeAll, selectedRouteKey])

  // Reuse schedule data we already have before spending provider quota on another lookup.
  const knownInfo: RouteFlight | null =
    selectedRoute ?? (liveSelected?.callsign ? routeAll.find((r) => r.callsign === liveSelected.callsign) ?? null : null)
  const fetched = useFlightInfo(isLive && liveSelected?.callsign && !knownInfo ? liveSelected.callsign : null)
  const info: InfoState = knownInfo ? { kind: 'ok', data: knownInfo } : fetched

  // The amber route line: the selected flight's route, else the airports picked in the search.
  const arc = useMemo(() => {
    if (!airports) return null
    const data = info.kind === 'ok' ? info.data : null
    const a = airports.byIata.get(data?.from.iata ?? fromAp?.iata ?? '')
    const b = airports.byIata.get(data?.to.iata ?? toAp?.iata ?? '')
    return a && b && a !== b ? routeArc(a, b) : null
  }, [airports, info, fromAp, toAp])

  const hasSelection = Boolean(demoSelected || liveSelected || selectedRoute)

  // The flight that the star in the details panel would save.
  const favInfo = info.kind === 'ok' ? info.data : null
  const currentFlight: FavFlight | null =
    liveSelected || selectedRoute
      ? makeFavFlight({
          callsign: liveSelected?.callsign || selectedRoute?.callsign || null,
          flightIata: favInfo?.flightIata ?? null,
          airline: favInfo?.airline ?? (liveSelected ? airlineFromCallsign(liveSelected.callsign) : null),
          from: favInfo?.from.iata ?? null,
          to: favInfo?.to.iata ?? null,
        })
      : null

  // Telemetry refreshes while something is selected (or live age counter is shown); pauses when tab is hidden.
  useEffect(() => {
    if (!hasSelection && !isLive) return
    let id = 0
    const ms = hasSelection ? 1000 : 5000
    const start = () => {
      clearInterval(id)
      if (!document.hidden) id = window.setInterval(() => setNow(Date.now()), ms)
    }
    const stop = () => clearInterval(id)
    const onVis = () => (document.hidden ? stop() : start())
    start()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [hasSelection, isLive])

  const demoTel = demoSelected ? telemetry(demoSelected, now) : null
  const liveTel = liveSelected && live.snapshot ? extrapolate(liveSelected, now / 1000 - live.snapshot.time) : null
  const progress = (() => {
    if (!liveSelected || !liveTel || !airports || info.kind !== 'ok') return null
    const a = airports.byIata.get(info.data.from.iata ?? '')
    const b = airports.byIata.get(info.data.to.iata ?? '')
    return a && b ? flightProgress(liveSelected, liveTel, a, b) : null
  })()

  // Camera: fly to the selected aircraft, or to the middle of the route when only airports are picked.
  const focusKey = liveSelected ? `live:${liveSelected.id}` : arc ? `arc:${arc.from.iata}-${arc.to.iata}` : null
  const focus = useMemo<CameraFocus | null>(() => {
    if (!focusKey) return null
    if (liveSelected && live.snapshot) {
      const p = extrapolate(liveSelected, Date.now() / 1000 - live.snapshot.time)
      return { key: focusKey, lat: p.lat, lng: p.lng, distance: 5 }
    }
    if (arc) {
      const mid = toLatLng(slerp(arc.a, arc.b, 0.5))
      return { key: focusKey, lat: mid.lat, lng: mid.lng, distance: Math.min(9, Math.max(4.6, 4.4 + arc.angle * 1.6)) }
    }
    return null
    // Only a new selection should move the camera, not every position update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])
  const ageSec = live.snapshot ? Math.max(0, Math.round(now / 1000 - live.snapshot.time)) : 0

  // ---- actions ------------------------------------------------------------
  const resetAll = () => {
    setF(defaultFilters)
    setFromAp(null)
    setToAp(null)
    setAirline(null)
    setSelectedId(null)
    setSelectedRouteKey(null)
  }

  const openDetails = () => {
    if (window.innerWidth < 1280) {
      setSheetView('details')
      setNavTab(2)
    }
  }

  const handleSelect = (id: string | null) => {
    setSelectedId(id)
    setSelectedRouteKey(null)
    if (id) openDetails()
  }

  const pickRouteFlight = (r: RouteFlight) => {
    setSelectedRouteKey(routeKey(r))
    setSelectedId(liveAll?.find((a) => a.callsign === r.callsign && r.callsign)?.id ?? null)
    openDetails()
  }

  // Tapping a saved airline, route or flight restores that search.
  const openFavAirline = (icao: string) => setAirline(airlineByIcao(icao))

  const openFavRoute = (r: FavRoute) => {
    setFromAp(airports?.byIata.get(r.from) ?? null)
    setToAp(airports?.byIata.get(r.to) ?? null)
    setSelectedId(null)
    setSelectedRouteKey(null)
  }

  const openFavFlight = (fl: FavFlight) => {
    const match = fl.callsign ? liveAll?.find((a) => a.callsign === fl.callsign) : undefined
    if (match) {
      handleSelect(match.id)
      return
    }
    // Not airborne right now: show its route so the schedule is one tap away.
    if (fl.from && fl.to && airports) openFavRoute({ from: fl.from, to: fl.to })
  }

  const handleNavChange = (idx: number) => {
    setNavTab(idx)
    if (idx === 0) setSheetView(null)
    if (idx === 1) setSheetView('search')
    if (idx === 2) setSheetView('details')
  }

  // ---- pieces of UI -------------------------------------------------------
  const badge = isLive ? (
    <span className="flex items-center gap-1.5 text-xs text-mist">
      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
      <strong className="text-foreground">LIVE</strong> · updated {ageSec < 90 ? `${ageSec}s` : `${Math.round(ageSec / 60)}m`} ago
    </span>
  ) : isDemo ? (
    <span className="flex items-center gap-1.5 text-xs text-mist">
      <span className="h-2 w-2 rounded-full bg-amber" />
      <strong className="text-foreground">DEMO</strong> · live server offline
    </span>
  ) : (
    <span className="text-xs text-mist">Connecting to live data…</span>
  )

  // Airlines on the chosen route if we know them, otherwise all major airlines.
  const airlineSearch = (q: string) => {
    const onRoute = routeAll
      .map((r) => airlineByIcao(callsignPrefix(r.callsign)))
      .filter((a): a is Airline => a !== null)
    const pool = onRoute.length ? [...new Map(onRoute.map((a) => [a.icao, a])).values()] : undefined
    return searchAirlines(q, pool)
  }

  const airportPicker = (label: string, placeholder: string, value: AirportRecord | null, onChange: (a: AirportRecord | null) => void) => (
    <Picker
      label={label}
      placeholder={placeholder}
      value={value}
      getText={airportLabel}
      getKey={(a) => a.iata}
      search={(q) => searchAirports(airports, q)}
      renderItem={(a) => (
        <span className="flex items-baseline justify-between gap-2">
          <span>
            <strong className="text-foreground">{a.city}</strong> <span className="text-mist">{a.iata}</span>
          </span>
          <span className="truncate text-xs text-mist">{a.country}</span>
        </span>
      )}
      onChange={onChange}
    />
  )

  const routeResults = routeActive && isLive && (
    <div className="space-y-1.5">
      {route.kind === 'loading' && <p className="text-xs text-mist">Finding flights…</p>}
      {route.kind === 'ok' && (
        <p className="text-xs text-mist">
          {routeShown.length} scheduled flight{routeShown.length === 1 ? '' : 's'} today · {liveVisible.length} airborne now
        </p>
      )}
      {route.kind === 'none' && <p className="text-xs text-mist">No flights found for this route today.</p>}
      {route.kind === 'unconfigured' && <p className="text-xs text-amber">Route search needs the aviationstack key on the server.</p>}
      {route.kind === 'quota' && <p className="text-xs text-amber">Route search is paused: the monthly provider limit is used up.</p>}
      {route.kind === 'error' && <p className="text-xs text-amber">Route search is temporarily unavailable.</p>}
      <div className="max-h-64 space-y-1.5 overflow-y-auto">
        {routeShown.map((r) => (
          <button
            key={routeKey(r)}
            onClick={() => pickRouteFlight(r)}
            className={`w-full rounded-xl border px-3 py-2 text-left text-xs hover:bg-white/10 ${
              routeKey(r) === selectedRouteKey ? 'border-primary/60 bg-white/10' : 'border-white/10 bg-white/5'
            }`}
          >
            <span className="flex items-center justify-between">
              <span className="font-semibold text-foreground">{r.flightIata ?? r.callsign}</span>
              <span className="flex items-center gap-1.5 text-mist">
                {titleCase(routeStatus(r))}
                <span className="h-2 w-2 rounded-full" style={{ background: statusColor[routeStatus(r)] }} />
              </span>
            </span>
            <span className="mt-0.5 flex items-center justify-between text-mist">
              <span>{r.airline ?? 'Unknown airline'}</span>
              <span>
                {r.from.iata} {clock(r.from.estimated ?? r.from.scheduled)} → {r.to.iata} {clock(r.to.estimated ?? r.to.scheduled)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )

  const simpleList = !routeActive && (f.query !== '' || airline !== null) && (
    <div className="max-h-52 space-y-1.5 overflow-y-auto">
      {(isLive
        ? liveVisible.slice(0, 6).map((a) => ({ id: a.id, title: a.callsign || a.id, sub: airlineFromCallsign(a.callsign) ?? '', color: '#ffb020' }))
        : demoVisible.slice(0, 6).map((x) => ({ id: x.id, title: x.callsign, sub: `${x.from.iata} → ${x.to.iata}`, color: statusColor[x.status] }))
      ).map((x) => (
        <button
          key={x.id}
          onClick={() => handleSelect(x.id)}
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-xs hover:bg-white/10"
        >
          <span className="font-semibold text-foreground">{x.title}</span>
          <span className="text-mist">{x.sub}</span>
          <span className="h-2 w-2 rounded-full" style={{ background: x.color }} />
        </button>
      ))}
    </div>
  )

  const shown = isLive ? liveVisible.length : demoVisible.length
  const total = isLive ? liveAll!.length : allFlights.length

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
        {airportPicker('From airport', 'From (city or code)', fromAp, setFromAp)}
        {airportPicker('To airport', 'To (city or code)', toAp, setToAp)}
      </div>

      {fromAp && toAp && (
        <SaveRow active={fav.hasRoute(fromAp.iata, toAp.iata)} onClick={() => fav.toggleRoute(fromAp.iata, toAp.iata)}>
          {fav.hasRoute(fromAp.iata, toAp.iata) ? 'Route saved' : `Save route ${fromAp.iata} → ${toAp.iata}`}
        </SaveRow>
      )}

      <Picker
        label="Airline"
        placeholder="All airlines"
        value={airline}
        getText={(a) => a.name}
        getKey={(a) => a.icao}
        search={airlineSearch}
        renderItem={(a) => (
          <span className="flex items-baseline justify-between gap-2">
            <strong className="text-foreground">{a.name}</strong>
            <span className="text-xs text-mist">{a.iata}</span>
          </span>
        )}
        onChange={setAirline}
      />

      {airline && (
        <SaveRow active={fav.hasAirline(airline.icao)} onClick={() => fav.toggleAirline(airline.icao)}>
          {fav.hasAirline(airline.icao) ? `${airline.name} is a favourite` : `Add ${airline.name} to favourites`}
        </SaveRow>
      )}

      <GlassInput
        type="search"
        intensity={4}
        placeholder="Callsign (e.g. AIC306)"
        value={f.query}
        onChange={(e) => set('query', e.target.value)}
        onClear={() => set('query', '')}
        aria-label="Callsign or flight number"
      />

      <div className="flex items-center justify-between text-xs text-mist">
        {badge}
        <GlassButton variant="clear" size="sm" onClick={resetAll}>
          Clear
        </GlassButton>
      </div>

      <div className="space-y-2 border-t border-white/10 pt-3">
        <p className="text-xs text-mist">
          Showing {shown.toLocaleString()} of {total.toLocaleString()} {isLive ? 'aircraft' : 'flights'}
          {isDemo && ' (demo data)'}
        </p>
        {routeResults}
        {simpleList}
        {shown === 0 && !routeActive && <p className="text-xs text-mist">No flights match these filters.</p>}
      </div>

      <FavouritesPanel
        favs={fav.favs}
        onOpenAirline={openFavAirline}
        onRemoveAirline={fav.toggleAirline}
        onOpenRoute={openFavRoute}
        onRemoveRoute={(r) => fav.toggleRoute(r.from, r.to)}
        onOpenFlight={openFavFlight}
        onRemoveFlight={fav.toggleFlight}
      />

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
    <FlightDetails
      hasSelection={hasSelection}
      onClear={() => {
        setSelectedId(null)
        setSelectedRouteKey(null)
      }}
      info={info}
      live={liveSelected && liveTel ? { aircraft: liveSelected, lat: liveTel.lat, lng: liveTel.lng } : null}
      progress={progress}
      routeOnly={Boolean(selectedRoute)}
      demo={demoSelected && demoTel ? { flight: demoSelected, tel: demoTel } : null}
      favourite={currentFlight ? { active: fav.hasFlight(currentFlight.key), onToggle: () => fav.toggleFlight(currentFlight) } : null}
    />
  )

  return (
    <div className="page-enter relative flex h-full flex-col overflow-hidden bg-night">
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
        <aside className="hidden min-h-0 w-80 shrink-0 lg:flex lg:flex-col">
          <GlassCard variant="regular" intensity={5} radius="26px" padding="0px" className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto p-[18px]">{filterControls}</div>
          </GlassCard>
        </aside>

        <main className="relative min-h-[50vh] flex-1">
          <Suspense
            fallback={<div className="absolute inset-0 grid place-items-center text-sm text-mist">Loading globe…</div>}
          >
            <FlightGlobe
              className="absolute inset-0"
              flights={demoVisible}
              skin={mode.skin}
              selected={demoSelected ?? arc}
              onSelect={handleSelect}
              autoRotateSpeed={autoRotate ? rotateSpeed : 0}
              showAtmosphere={showAtmosphere}
              paused={hasSelection}
              live={isLive ? { aircraft: liveVisible, time: live.snapshot!.time, selectedId } : undefined}
              focus={focus}
            />
          </Suspense>
        </main>

        <aside className="hidden min-h-0 w-80 shrink-0 xl:flex xl:flex-col">
          <GlassCard variant="regular" intensity={5} radius="26px" padding="0px" className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto p-[18px]">{detailsContent}</div>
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