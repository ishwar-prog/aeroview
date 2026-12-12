import { useState } from 'react'
import { airlineByIcao, airlineByName, callsignPrefix, type Airline } from '@/lib/airlines'
import { bookingLinks, defaultTravelDate, todayISO } from '@/lib/booking'
import type { InfoState } from '@/lib/live'

// "Book" box in the flight details. Links open the airline's own site, or a comparison site with the
// route and date prefilled. AEROVIEW never handles payment or personal details.

const linkClass =
  'rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center text-xs font-medium text-foreground transition hover:bg-white/10'

function BookingCard({ from, to, airline, defaultDate }: { from: string | null; to: string | null; airline: Airline | null; defaultDate: string }) {
  const [date, setDate] = useState(defaultDate)
  const links = from && to ? bookingLinks(from, to, date) : null

  return (
    <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Book this trip</h3>
        {from && to && (
          <span className="text-xs text-mist">
            {from} → {to}
          </span>
        )}
      </div>

      {from && to && (
        <label className="flex items-center justify-between gap-2 text-xs text-mist">
          Travel date
          <input
            type="date"
            value={date}
            min={todayISO()}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-foreground [color-scheme:dark]"
          />
        </label>
      )}

      {airline?.site && (
        <a
          href={airline.site}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-xl bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          Book on {airline.name} ↗
        </a>
      )}

      {links ? (
        <div className="grid grid-cols-3 gap-2">
          {links.map((l) => (
            <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
              {l.label} ↗
            </a>
          ))}
        </div>
      ) : (
        from && to && <p className="text-xs text-amber">Pick today or a later date to compare prices.</p>
      )}

      <p className="text-[11px] text-mist/70">
        Opens in a new tab. You book on their site; AEROVIEW doesn't sell tickets or see your payment details.
        {airline?.site ? ' The airline link goes to its homepage.' : ''}
      </p>
    </div>
  )
}

// Works out the route, airline and a sensible date from what we know about the selected flight.
export default function BookingSection({ info, callsign }: { info: InfoState; callsign: string | null }) {
  const d = info.kind === 'ok' ? info.data : null
  const airline = airlineByIcao(callsignPrefix(callsign)) ?? airlineByName(d?.airline ?? null)
  const from = d?.from.iata ?? null
  const to = d?.to.iata ?? null
  if (!(from && to) && !airline?.site) return null
  return (
    <BookingCard
      key={`${from}-${to}-${airline?.icao ?? ''}`}
      from={from}
      to={to}
      airline={airline}
      defaultDate={defaultTravelDate(d?.from.scheduled ?? null)}
    />
  )
}