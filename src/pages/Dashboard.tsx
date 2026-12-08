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
import Picker from '@/components/Picker'
import AeroLogo from '@/components/AeroLogo'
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
import { extrapolate, filterLive, useFlightInfo, useLiveAircraft, type FlightInfo, type InfoState } from '@/lib/live'
import { routeStatus, useRouteFlights, type RouteFlight } from '@/lib/route'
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
// aviationstack times are local to each airport (their "+00:00" offset is not real), so show the clock part as-is.
const clock = (iso: string | null) => (iso ? iso.slice(11, 16) : '--:--')
const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1)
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

const Stat = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
    <dt className="text-xs text-mist">{k}</dt>
    <dd className="font-semibold text-foreground">{v}</dd>
  </div>
)

const infoMessages = {
  none: 'No schedule found for this callsign (private, cargo or military flights often have none).',
  unconfigured: 'Schedule lookup is not configured on the server yet.',
  quota: 'Schedule lookups are paused: the monthly provider limit is used up.',
  error: 'Schedule lookup is temporarily unavailable.',
}

// Schedule + status block (data comes from our server, which calls aviationstack).
function ScheduleBlock({ info }: { info: InfoState }) {
  if (info.kind === 'idle') return null
  if (info.kind === 'loading') return <p className="text-xs text-mist">Looking up schedule…</p>
  if (info.kind !== 'ok') return <p className="text-xs text-mist">{infoMessages[info.kind]}</p>
  const d: FlightInfo = info.data
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-center justify-between text-xs text-mist">
        <span>
          {d.flightIata ?? 'Schedule'}
          {d.airline ? ` · ${d.airline}` : ''}
        </span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-foreground">{titleCase(d.status)}</span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>
          <strong className="text-foreground">{d.from.iata ?? '---'}</strong>
          <span className="block text-xs text-mist">{clock(d.from.actual ?? d.from.estimated ?? d.from.scheduled)}</span>
        </span>
        <span className="text-mist">→</span>
        <span className="text-right">
          <strong className="text-foreground">{d.to.iata ?? '---'}</strong>
          <span className="block text-xs text-mist">{clock(d.to.estimated ?? d.to.scheduled)}</span>
        </span>
      </div>
      <p className="text-xs text-mist">
        {d.from.airport ?? ''} → {d.to.airport ?? ''}
      </p>
      {(d.to.delayMin || d.from.delayMin) && (
        <p className="text-xs text-amber">Delayed {d.to.delayMin ?? d.from.delayMin} min</p>
      )}
      <p className="text-xs text-mist">
        {[d.from.terminal && `Dep terminal ${d.from.terminal}`, d.from.gate && `gate ${d.from.gate}`, d.aircraft.registration]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="text-[11px] text-mist/70">Times are local to each airport.</p>
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [modeIndex, setModeIndex] = useState(0)
  const [navTab, setNavTab] = useState(0)
  const [f, setF] = useState<Filters>(defaultFilters)
  const [fromAp, setFromAp] = useState<AirportRecord | null>(null)
  const [toAp, setToAp] = useState<AirportRecord | null>(null)
  const [airline, setAirline] = useState<Airline | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedRouteKey, setSelectedRouteKey] = useState<string | null>(null)
  const [sheetView, setSheetView] = useState<'search' | 'details' | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const [autoRotate, setAutoRotate] = useState(true)
  const [rotateSpeed, setRotateSpeed] = useState(0.3)
  const [showAtmosphere, setShowAtmosphere] = useState(true)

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

  // Telemetry refreshes while something is selected; the globe itself animates every frame.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), hasSelection ? 1000 : 5000)
    return () => clearInterval(id)
  }, [hasSelection])

  const demoTel = demoSelected ? telemetry(demoSelected, now) : null
  const liveTel = liveSelected && live.snapshot ? extrapolate(liveSelected, now / 1000 - live.snapshot.time) : null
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
        {hasSelection && (
          <GlassButton
            variant="clear"
            size="sm"
            onClick={() => {
              setSelectedId(null)
              setSelectedRouteKey(null)
            }}
          >
            Clear
          </GlassButton>
        )}
      </div>

      {liveSelected && liveTel ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <p className="font-display text-lg font-bold text-foreground">{liveSelected.callsign || liveSelected.id}</p>
            <p className="text-xs text-mist">{airlineFromCallsign(liveSelected.callsign) ?? 'Airline unknown'} · ICAO24 {liveSelected.id}</p>
          </div>
          <ScheduleBlock info={info} />
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Stat k="Altitude" v={`${Math.round(liveSelected.altM * 3.28084).toLocaleString()} ft`} />
            <Stat k="Speed" v={`${Math.round(liveSelected.velMs * 1.94384)} kt`} />
            <Stat k="Heading" v={`${Math.round(liveSelected.track)}°`} />
            <Stat k="Vertical" v={`${Math.round(liveSelected.vrMs * 196.85).toLocaleString()} fpm`} />
          </dl>
          <p className="text-xs text-mist">
            {liveTel.lat.toFixed(2)}°, {liveTel.lng.toFixed(2)}° · ADS-B via OpenSky, position projected between updates.
          </p>
        </div>
      ) : selectedRoute ? (
        <div className="space-y-3">
          <ScheduleBlock info={info} />
          <p className="text-xs text-mist">
            No live position for this flight right now. It may not have departed yet, or its transponder isn't being tracked.
          </p>
        </div>
      ) : demoSelected && demoTel ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-bold text-foreground">{demoSelected.callsign}</p>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-medium text-black"
                style={{ background: statusColor[demoSelected.status] }}
              >
                {statusLabel(demoSelected.status)}
              </span>
            </div>
            <p className="text-xs text-mist">{demoSelected.airlineName}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between text-sm">
              <span>
                <strong className="text-foreground">{demoSelected.from.iata}</strong>
                <span className="block text-xs text-mist">{demoSelected.from.city}</span>
              </span>
              <span className="text-mist">→</span>
              <span className="text-right">
                <strong className="text-foreground">{demoSelected.to.iata}</strong>
                <span className="block text-xs text-mist">{demoSelected.to.city}</span>
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(demoTel.t * 100)}%` }} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Stat k="Altitude" v={`${demoTel.altitudeFt.toLocaleString()} ft`} />
            <Stat k="Speed" v={`${demoTel.speedKts} kt`} />
            <Stat k="Heading" v={`${Math.round(demoTel.heading)}°`} />
            <Stat k="ETA" v={demoTel.t >= 1 ? 'Arrived' : formatEta(demoTel.etaMin)} />
          </dl>
          <p className="text-xs text-mist">
            {demoTel.lat.toFixed(2)}°, {demoTel.lng.toFixed(2)}° · Demo data, sped up.
          </p>
        </div>
      ) : (
        <p className="text-sm text-mist">
          Pick a route, tap an aircraft on the globe, or search a callsign to see its position, telemetry and schedule.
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