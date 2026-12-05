import type { GlobeMarker } from '@/components/ui/3d-globe'

// Self-contained plane icon (no external image requests).
const icon =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#070b1a"/><path d="M12 3l2 7 7 3v2l-7-1-1 4 2 1v1l-3-.5L9 20v-1l2-1-1-4-7 1v-2l7-3z" fill="#ffb020"/></svg>`,
  )

const m = (lat: number, lng: number, label: string): GlobeMarker => ({ lat, lng, label, src: icon })

// Placeholder airports until live data arrives in Phase 3.
export const airportMarkers: GlobeMarker[] = [
  m(19.0896, 72.8656, 'Mumbai (BOM)'),
  m(35.5494, 139.7798, 'Tokyo Haneda (HND)'),
  m(28.5562, 77.1, 'Delhi (DEL)'),
  m(25.2532, 55.3657, 'Dubai (DXB)'),
  m(51.47, -0.4543, 'London Heathrow (LHR)'),
  m(49.0097, 2.5479, 'Paris CDG (CDG)'),
  m(40.6413, -73.7781, 'New York JFK (JFK)'),
  m(33.9416, -118.4085, 'Los Angeles (LAX)'),
  m(1.3644, 103.9915, 'Singapore Changi (SIN)'),
  m(-33.9399, 151.1753, 'Sydney (SYD)'),
]