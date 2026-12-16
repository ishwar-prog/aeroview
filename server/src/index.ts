import dns from 'node:dns'
import compression from 'compression'

dns.setDefaultResultOrder('ipv4first')
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { config } from './config.js'
import { getSnapshot, getStatus, startPolling } from './opensky.js'
import { getUsage, lookupFlight, lookupRoute, type LookupResult } from './schedule.js'
import { installWeb } from './web.js'

const app = express()
app.set('trust proxy', config.TRUST_PROXY)

// Everything the site loads comes from our own origin, plus Google Fonts for the typeface.
// 'unsafe-inline' for styles is needed because the UI sets inline style attributes; scripts stay locked to self.
const csp = {
  useDefaults: false,
  reportOnly: config.CSP_MODE === 'report-only',
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    imgSrc: ["'self'", 'data:', 'blob:'],
    connectSrc: ["'self'"],
    workerSrc: ["'self'", 'blob:'],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    upgradeInsecureRequests: [],
  },
}

app.use(
  helmet({
    contentSecurityPolicy: config.CSP_MODE === 'off' ? false : csp,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use((_req, res, next) => {
  // Browser features this site never uses stay switched off, even if a script tried.
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()')
  next()
})
app.use(
  cors({
    // Only the frontend origins listed in CORS_ORIGINS may call this API from a browser.
    origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
    methods: ['GET'],
    exposedHeaders: ['ETag'],
  }),
)
app.use(compression())

// Plain liveness check for the hosting platform (no secrets, no upstream calls).
app.get('/healthz', (_req, res) => {
  res.set('Cache-Control', 'no-store').type('text/plain').send('ok')
})

const limiter = (limit: number) =>
  rateLimit({ windowMs: 60_000, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited' } })

app.use('/api', limiter(120))

app.get('/api/health', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ ok: true, live: getStatus(), schedule: getUsage() })
})

// Worldwide airborne aircraft, served from the in-memory snapshot (no upstream call per request).
app.get('/api/aircraft', (req, res) => {
  const snap = getSnapshot()
  if (!snap) {
    res.set('Retry-After', '5').status(503).json({ error: 'warming_up' })
    return
  }
  const etag = `"${snap.version}"`
  res.set({ ETag: etag, 'Cache-Control': 'public, max-age=15' })
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end()
    return
  }
  res.type('application/json').send(snap.json)
})

// Maps a lookup outcome to an HTTP response. Shared by the flight and route endpoints.
function send<T>(res: express.Response, r: LookupResult<T>, wrap: (data: T) => unknown = (d) => d) {
  res.set('Cache-Control', 'no-store')
  switch (r.kind) {
    case 'ok':
      res.json(wrap(r.data))
      return
    case 'none':
      res.status(404).json({ error: 'not_found' })
      return
    case 'unconfigured':
      res.status(501).json({ error: 'not_configured' })
      return
    case 'quota':
      res.status(429).json({ error: 'quota_exhausted' })
      return
    default:
      res.status(502).json({ error: 'upstream_error' })
  }
}

// Callsigns are letters and digits only (e.g. AIC306). Strict validation keeps junk out of the upstream request
// and out of the cache key space.
const callsignSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,8}$/)

// Stricter limit here: each cache miss spends monthly provider quota.
app.get('/api/flight/:callsign', limiter(20), async (req, res) => {
  const parsed = callsignSchema.safeParse(req.params.callsign)
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_callsign' })
    return
  }
  send(res, await lookupFlight(parsed.data))
})

// Flights on a route: ?from=BOM&to=HND (either one may be omitted, but not both). IATA codes only.
const iata = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/)
const routeSchema = z
  .object({ from: iata.optional(), to: iata.optional() })
  .refine((q) => q.from || q.to, { message: 'from or to is required' })

app.get('/api/route', limiter(10), async (req, res) => {
  const parsed = routeSchema.safeParse({ from: req.query.from, to: req.query.to })
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid_route' })
    return
  }
  send(res, await lookupRoute(parsed.data.from, parsed.data.to), (flights) => ({ flights }))
})

// Unknown API paths get JSON, never the website.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'not_found' })
})

// The website itself (static files, sitemap, single-page-app fallback).
installWeb(app)

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found' })
})

// Never leak stack traces to clients.
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[server]', err instanceof Error ? err.message : 'unknown error')
  res.status(500).json({ error: 'internal_error' })
})

const server = app.listen(config.PORT, () => {
  console.log(
    `AEROVIEW on :${config.PORT} | OpenSky: ${config.openskyAuthed ? 'authenticated' : 'anonymous (slow polling)'} | schedules: ${config.scheduleEnabled ? 'on' : 'off'} | CSP: ${config.CSP_MODE}`,
  )
  startPolling()
})

// Hosting platforms stop containers with SIGTERM: finish in-flight requests, then exit.
const shutdown = () => {
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 10_000).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
process.on('unhandledRejection', (e) => console.error('[server] unhandled rejection', e instanceof Error ? e.message : 'unknown'))