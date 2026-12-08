// Builds src/data/airports.json from OurAirports (public domain): https://ourairports.com/data/
// Run with: node scripts/build-airports.mjs   (needs internet; commit the generated file)
import { writeFile } from 'node:fs/promises'

const SOURCE = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv'

// Minimal CSV parser that handles quoted fields, commas and escaped quotes.
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (c !== '\r') field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}

const res = await fetch(SOURCE)
if (!res.ok) throw new Error(`Download failed: ${res.status}`)
const [header, ...rows] = parseCsv(await res.text())
const col = Object.fromEntries(header.map((h, i) => [h, i]))

// [iata, name, city, country, lat, lng, size]  (size: L = large, M = medium, S = small with scheduled service)
const out = []
for (const r of rows) {
  const iata = r[col.iata_code]
  const type = r[col.type]
  if (!/^[A-Z]{3}$/.test(iata) || r[col.scheduled_service] !== 'yes') continue
  if (!['large_airport', 'medium_airport', 'small_airport'].includes(type)) continue
  const lat = Number(r[col.latitude_deg])
  const lng = Number(r[col.longitude_deg])
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
  out.push([iata, r[col.name], r[col.municipality] || r[col.name], r[col.iso_country], +lat.toFixed(4), +lng.toFixed(4), type[0].toUpperCase()])
}
out.sort((a, b) => a[0].localeCompare(b[0]))
await writeFile(new URL('../src/data/airports.json', import.meta.url), JSON.stringify(out))
console.log(`Wrote ${out.length} airports`)