import compression from 'compression'
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { config } from './config.js'
import { getSnapshot, getStatus, startPolling } from './opensky.js'
import { getUsage, lookupFlight } from './schedule.js'

const app = express()
app.set('trust proxy', config.TRUST_PROXY)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(
  cors({
    // Only the frontend origins listed in CORS_ORIGINS may call this API from a browser.
    origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
    methods: ['GET'],
    exposedHeaders: ['ETag'],
  }),
)
app.use(compression())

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
  const r = await lookupFlight(parsed.data)
  res.set('Cache-Control', 'no-store')
  switch (r.kind) {
    case 'ok':
      res.json(r.data)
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
})

app.use((_req, res) => {
  res.status(404).json({ error: 'not_found' })
})

// Never leak stack traces to clients.
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[server]', err instanceof Error ? err.message : 'unknown error')
  res.status(500).json({ error: 'internal_error' })
})

app.listen(config.PORT, () => {
  console.log(
    `AEROVIEW API on :${config.PORT} | OpenSky: ${config.openskyAuthed ? 'authenticated' : 'anonymous (slow polling)'} | schedules: ${config.scheduleEnabled ? 'on' : 'off'}`,
  )
  startPolling()
})