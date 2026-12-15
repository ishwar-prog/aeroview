import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { config } from './config.js'

// Serves the built website (../dist) from the same process as the API: one service, one address, no CORS.
// If the website hasn't been built (local API-only development) this does nothing.

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist')
const indexFile = path.join(dist, 'index.html')

export function installWeb(app: express.Express) {
  if (!fs.existsSync(indexFile)) {
    console.log('[web] no build found, serving the API only')
    return
  }

  const site = config.publicUrl ?? ''
  if (!site) console.warn('[web] PUBLIC_URL is not set: link previews and the sitemap will use relative URLs')
  // The page template contains __SITE_URL__ for absolute links (canonical, social previews); fill it in once.
  const html = fs.readFileSync(indexFile, 'utf8').replaceAll('__SITE_URL__', site)

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}`)
  })

  app.get('/sitemap.xml', (_req, res) => {
    const urls = ['/', '/dashboard'].map((p) => `<url><loc>${site}${p}</loc></url>`).join('')
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
  })

  app.use(
    express.static(dist, {
      index: false,
      // Built files have a hash in their name, so they can be cached forever; everything else for a day.
      setHeaders(res, file) {
        res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'public, max-age=86400')
      },
    }),
  )

  // Single-page app: any other GET (e.g. /dashboard opened directly or refreshed) gets the app shell.
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.set('Cache-Control', 'no-cache').type('html').send(html)
  })
}