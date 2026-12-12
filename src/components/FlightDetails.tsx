import { GlassButton } from '@zakisheriff/liquid-glass'
import { airlineFromCallsign } from '@/lib/airlines'
import { statusColor, type telemetry, type SimFlight } from '@/lib/flights'
import { clock, formatDuration, formatKm, statusLabel, titleCase } from '@/lib/format'
import type { LiveAircraft, FlightInfo, InfoState } from '@/lib/live'
import { flightPhase, type FlightProgress } from '@/lib/progress'
import { StarButton } from '@/components/Favourites'
import BookingSection from '@/components/BookingCard'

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
        {[
          d.from.terminal && `Dep terminal ${d.from.terminal}`,
          d.from.gate && `gate ${d.from.gate}`,
          d.to.terminal && `Arr terminal ${d.to.terminal}`,
          d.to.gate && `gate ${d.to.gate}`,
          d.aircraft.icao && `Aircraft ${d.aircraft.icao}`,
          d.aircraft.registration,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p className="text-[11px] text-mist/70">Times are local to each airport.</p>
    </div>
  )
}

// Route progress: a bar from origin to destination, distance flown, and an estimated arrival.
function ProgressCard({ progress, info }: { progress: FlightProgress; info: InfoState }) {
  const d = info.kind === 'ok' ? info.data : null
  const pct = Math.round(progress.pct * 100)
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-center justify-between text-sm">
        <strong className="text-foreground">{d?.from.iata}</strong>
        <span className="text-xs text-mist">{pct}% of the way</span>
        <strong className="text-foreground">{d?.to.iata}</strong>
      </div>
      <div className="relative mt-3 h-1.5 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        <span
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-night bg-amber"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-mist">
        <span>{formatKm(progress.flownKm)} flown</span>
        <span>{formatKm(progress.remainingKm)} to go</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Stat k="Est. arrival in" v={progress.etaMin === null ? '—' : formatDuration(progress.etaMin)} />
        <Stat k="Scheduled arrival" v={clock(d?.to.estimated ?? d?.to.scheduled ?? null)} />
      </dl>
      <p className="mt-2 text-[11px] text-mist/70">Estimated from position and ground speed; the airline's time may differ.</p>
    </div>
  )
}

interface Props {
  hasSelection: boolean
  onClear: () => void
  info: InfoState
  live: { aircraft: LiveAircraft; lat: number; lng: number } | null
  progress: FlightProgress | null
  routeOnly: boolean
  demo: { flight: SimFlight; tel: ReturnType<typeof telemetry> } | null
  favourite?: { active: boolean; onToggle: () => void } | null
}

export default function FlightDetails({ hasSelection, onClear, info, live, progress, routeOnly, demo, favourite = null }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-bold">Flight details</h2>
        {hasSelection && (
          <div className="flex items-center gap-1">
            {favourite && (
              <StarButton
                active={favourite.active}
                onClick={favourite.onToggle}
                label={favourite.active ? 'Remove from favourites' : 'Save to favourites'}
              />
            )}
            <GlassButton variant="clear" size="sm" onClick={onClear}>
              Clear
            </GlassButton>
          </div>
        )}
      </div>

      {live ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-lg font-bold text-foreground">{live.aircraft.callsign || live.aircraft.id}</p>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-foreground">
                {flightPhase(live.aircraft.altM, live.aircraft.vrMs)}
              </span>
            </div>
            <p className="text-xs text-mist">
              {airlineFromCallsign(live.aircraft.callsign) ?? (info.kind === 'ok' ? info.data.airline : null) ?? 'Airline unknown'} · ICAO24{' '}
              {live.aircraft.id}
            </p>
          </div>
          <ScheduleBlock info={info} />
          {progress && <ProgressCard progress={progress} info={info} />}
          <BookingSection info={info} callsign={live.aircraft.callsign} />
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Stat k="Altitude" v={`${Math.round(live.aircraft.altM * 3.28084).toLocaleString()} ft`} />
            <Stat k="Speed" v={`${Math.round(live.aircraft.velMs * 1.94384)} kt`} />
            <Stat k="Heading" v={`${Math.round(live.aircraft.track)}°`} />
            <Stat k="Vertical" v={`${Math.round(live.aircraft.vrMs * 196.85).toLocaleString()} fpm`} />
          </dl>
          <p className="text-xs text-mist">
            {live.lat.toFixed(2)}°, {live.lng.toFixed(2)}° · ADS-B via OpenSky, position projected between updates.
          </p>
        </div>
      ) : routeOnly ? (
        <div className="space-y-3">
          <ScheduleBlock info={info} />
          <BookingSection info={info} callsign={null} />
          <p className="text-xs text-mist">
            No live position for this flight right now. It may not have departed yet, or its transponder isn't being tracked.
          </p>
        </div>
      ) : demo ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-bold text-foreground">{demo.flight.callsign}</p>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-medium text-black"
                style={{ background: statusColor[demo.flight.status] }}
              >
                {statusLabel(demo.flight.status)}
              </span>
            </div>
            <p className="text-xs text-mist">{demo.flight.airlineName}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="flex items-center justify-between text-sm">
              <span>
                <strong className="text-foreground">{demo.flight.from.iata}</strong>
                <span className="block text-xs text-mist">{demo.flight.from.city}</span>
              </span>
              <span className="text-mist">→</span>
              <span className="text-right">
                <strong className="text-foreground">{demo.flight.to.iata}</strong>
                <span className="block text-xs text-mist">{demo.flight.to.city}</span>
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(demo.tel.t * 100)}%` }} />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Stat k="Altitude" v={`${demo.tel.altitudeFt.toLocaleString()} ft`} />
            <Stat k="Speed" v={`${demo.tel.speedKts} kt`} />
            <Stat k="Heading" v={`${Math.round(demo.tel.heading)}°`} />
            <Stat k="ETA" v={demo.tel.t >= 1 ? 'Arrived' : formatDuration(demo.tel.etaMin)} />
          </dl>
          <p className="text-xs text-mist">
            {demo.tel.lat.toFixed(2)}°, {demo.tel.lng.toFixed(2)}° · Demo data, sped up.
          </p>
        </div>
      ) : (
        <p className="text-sm text-mist">
          Pick a route, tap an aircraft on the globe, or search a callsign to see its position, telemetry and schedule.
        </p>
      )}
    </div>
  )
}