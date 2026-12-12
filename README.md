# AEROVIEW
Global flight discovery and live tracking. *The world, seen through flight.*

Explore every aircraft in the sky on an interactive 3D globe, search a route like Mumbai to Tokyo, pick a flight, and follow it live. No account needed. Booking happens on the airline's or a booking partner's site.

## Stack
- **Web:** Vite, React 19, TypeScript, Tailwind v4, React Router, react-three-fiber (three.js), `@zakisheriff/liquid-glass`
- **Server (`server/`):** Node, Express 5, TypeScript. Keeps API keys off the browser, caches provider data, enforces rate limits.
- **Data:** OpenSky Network (live positions), aviationstack (schedules and status), OurAirports (airports), Natural Earth via `world-atlas` (map)

## Run locally (Windows PowerShell)
```powershell
npm install
cd server
npm install
Copy-Item .env.example .env   # then fill in your keys
cd ..
```
Two terminals:
```powershell
# terminal 1: API server
cd server
npm run dev
```
```powershell
# terminal 2: web app
npm run dev
```
The dashboard falls back to demo data if the server is not running.

Regenerate the airport list (needs internet): `node scripts/build-airport.mjs`

## Structure
```
src/
  components/   FlightGlobe, LiveAircraftLayer, planeGeometry, FlightDetails, BookingCard, Favourites, Picker, AeroLogo, Starfield, ui/
  pages/        Landing, Dashboard
  lib/          live data, route search, airports, airlines, progress/ETA, booking links, favourites, preferences, storage, geo math
  data/         airports.json (generated)
server/src/     config, opensky poller, aviationstack lookups, API routes
scripts/        data generation
```

## API (server)
| Endpoint | What it does |
|---|---|
| `GET /api/aircraft` | Worldwide airborne aircraft (cached snapshot, ETag) |
| `GET /api/flight/:callsign` | Schedule and status for one flight |
| `GET /api/route?from=BOM&to=HND` | Flights on a route today |
| `GET /api/health` | Poller status and schedule-quota usage |

## Booking
AEROVIEW does not sell tickets. The flight details link out to the airline's own site and to Google Flights, Skyscanner and Kayak with the route and date prefilled (`src/lib/booking.ts`). Links are built only from validated airport codes, a real calendar date and fixed hosts, open in a new tab with `noopener noreferrer`, and never include text from an API. If an affiliate programme is added later, add `sponsored` to the link `rel` and disclose it.

## Privacy and security notes
- Favourites and preferences are saved in the browser only (`localStorage`); nothing about users is sent to a server
- Stored data is validated on every read, and list sizes are capped
- Provider keys exist only in `server/.env`; nothing secret is `VITE_`-prefixed
- Inputs validated before use as cache keys or upstream parameters
- Per-IP rate limits plus one hard monthly budget for schedule lookups
- CORS allowlist, `helmet` headers, generic error responses

## Git workflow
`main` is always deployable. One branch per phase, PR into `main`, conventional commits (`feat:`, `fix:`, `chore:`). CI runs typecheck and build on every PR.

## Roadmap
- [x] 1. Foundation: landing page, branding, dashboard layout
- [x] 2. Globe: 3D globe, aircraft, routes, three globe styles
- [x] 3. API integration: OpenSky live positions, aviationstack schedules
- [x] 4. Flight discovery: airport and airline search, route flights
- [x] 5. Flight details: route progress, ETA, flight phase, camera fly-to
- [x] 6. Personalization: favourites (flights, airlines, routes), saved preferences, airliner icon
- [x] 7. Booking: airline site and comparison-site links with route and date prefilled
- [ ] 8. Launch: self-hosted textures, deploy, security pass, SEO, attributions

## Data attributions
Live positions: OpenSky Network. Schedules: aviationstack. Airports: OurAirports (public domain). Map: Natural Earth.