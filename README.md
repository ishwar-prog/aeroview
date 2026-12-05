# AEROVIEW
Global flight discovery and live tracking. *The world, seen through flight.*

## Stack
Vite + React 19 + TypeScript + Tailwind v4 + React Router.
Phase 2 adds the globe layer (CesiumJS). Phase 3 adds a small Node/Express proxy so API keys never reach the browser.

## Run
```bash
npm install
npm run dev
```

## Structure
```
src/
  components/  Starfield, RouteArc
  pages/       Landing, Dashboard
  lib/         types, (later) API clients
.github/       PR template
```

## Git workflow
`main` is always deployable. One branch per phase (`phase-1-foundation`), PR into `main`, squash merge, conventional commits (`feat:`, `fix:`, `chore:`).

## Roadmap
- [x] 1. Foundation: landing page, branding, dashboard layout
- [ ] 2. Globe: 3D globe, aircraft markers, routes, 3 globe styles
- [ ] 3. API integration
- [ ] 4. Flight discovery
- [ ] 5. Flight details
- [ ] 6. Personalization
- [ ] 7. Booking redirects
- [ ] 8. Launch

## Phase 1 checklist
- [ ] `npm run build` passes
- [ ] Landing: hero, features, "Enter the flight dashboard" button
- [ ] Starfield animates, stops with reduced motion
- [ ] Dashboard: filters, globe-style switcher, details panel
- [ ] Works at 375px / 768px / 1440px