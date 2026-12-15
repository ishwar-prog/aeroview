import 'dotenv/config'
import { z } from 'zod'

// Empty strings (a copied .env.example) count as "not set".
const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v)

const schema = z.object({
  PORT: z.coerce.number().int().default(8787),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // The public address of the site (no trailing slash), used for link previews, robots.txt and the sitemap.
  PUBLIC_URL: z.preprocess(blank, z.string().url().optional()),
  // Content-Security-Policy: start in report-only, check the browser console, then switch to enforce.
  CSP_MODE: z.enum(['enforce', 'report-only', 'off']).default('report-only'),
  OPENSKY_CLIENT_ID: z.preprocess(blank, z.string().optional()),
  OPENSKY_CLIENT_SECRET: z.preprocess(blank, z.string().optional()),
  OPENSKY_POLL_SECONDS: z.coerce.number().int().min(90).default(120),
  AVIATIONSTACK_KEY: z.preprocess(blank, z.string().optional()),
  AVIATIONSTACK_BASE: z.string().url().default('http://api.aviationstack.com/v1'),
  AVIATIONSTACK_MONTHLY_BUDGET: z.coerce.number().int().min(0).default(90),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  // Field names only: never print values, they may be secrets.
  console.error('Invalid environment:', Object.keys(parsed.error.flatten().fieldErrors).join(', '))
  process.exit(1)
}
const env = parsed.data

export const config = {
  ...env,
  publicUrl: env.PUBLIC_URL?.replace(/\/+$/, ''),
  corsOrigins: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  openskyAuthed: Boolean(env.OPENSKY_CLIENT_ID && env.OPENSKY_CLIENT_SECRET),
  scheduleEnabled: Boolean(env.AVIATIONSTACK_KEY),
}