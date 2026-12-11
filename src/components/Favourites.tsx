import type { ReactNode } from 'react'
import type { FavFlight, FavRoute, Favourites } from '@/lib/favourites'
import { airlineByIcao } from '@/lib/airlines'

const Star = ({ filled }: { filled: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9-4.3-4.1 5.9-.8z" />
  </svg>
)

// Star toggle used in the flight details header.
export function StarButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/10 ${active ? 'text-amber' : 'text-mist'}`}
    >
      <Star filled={active} />
    </button>
  )
}

// Small "add to favourites" line under a filter.
export function SaveRow({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-1.5 text-xs transition ${active ? 'text-amber' : 'text-mist hover:text-foreground'}`}
    >
      <Star filled={active} />
      {children}
    </button>
  )
}

function Chip({ label, onOpen, onRemove }: { label: string; onOpen: () => void; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 text-xs">
      <button type="button" onClick={onOpen} className="py-1 pl-2.5 pr-1.5 hover:text-foreground">
        {label}
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label} from favourites`} className="py-1 pl-0.5 pr-2 text-mist hover:text-foreground">
        ×
      </button>
    </span>
  )
}

interface PanelProps {
  favs: Favourites
  onOpenAirline: (icao: string) => void
  onRemoveAirline: (icao: string) => void
  onOpenRoute: (r: FavRoute) => void
  onRemoveRoute: (r: FavRoute) => void
  onOpenFlight: (f: FavFlight) => void
  onRemoveFlight: (f: FavFlight) => void
}

// Quick access to saved airlines, routes and flights. Renders nothing until something has been saved.
export function FavouritesPanel({ favs, onOpenAirline, onRemoveAirline, onOpenRoute, onRemoveRoute, onOpenFlight, onRemoveFlight }: PanelProps) {
  if (!favs.airlines.length && !favs.routes.length && !favs.flights.length) return null
  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <h3 className="text-xs font-semibold text-foreground">Favourites</h3>

      {favs.airlines.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {favs.airlines.map((icao) => (
            <Chip key={icao} label={airlineByIcao(icao)?.name ?? icao} onOpen={() => onOpenAirline(icao)} onRemove={() => onRemoveAirline(icao)} />
          ))}
        </div>
      )}

      {favs.routes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {favs.routes.map((r) => (
            <Chip key={`${r.from}-${r.to}`} label={`${r.from} → ${r.to}`} onOpen={() => onOpenRoute(r)} onRemove={() => onRemoveRoute(r)} />
          ))}
        </div>
      )}

      {favs.flights.length > 0 && (
        <div className="max-h-44 space-y-1.5 overflow-y-auto">
          {favs.flights.map((f) => (
            <div key={f.key} className="flex items-center rounded-xl border border-white/10 bg-white/5 text-xs">
              <button type="button" onClick={() => onOpenFlight(f)} className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/10">
                <span className="font-semibold text-foreground">{f.key}</span>
                <span className="truncate text-mist">{f.from && f.to ? `${f.from} → ${f.to}` : f.airline ?? ''}</span>
              </button>
              <button type="button" onClick={() => onRemoveFlight(f)} aria-label={`Remove ${f.key} from favourites`} className="px-2.5 py-2 text-mist hover:text-foreground">
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}