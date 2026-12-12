// Major airlines, keyed by the 3-letter ICAO prefix that appears at the start of ADS-B callsigns (AIC306 = Air India 306).
export interface Airline {
  icao: string
  iata: string
  name: string
  site?: string // the airline's own website (not set for cargo carriers)
}

export const airlines: Airline[] = [
  { icao: 'AIC', iata: 'AI', name: 'Air India', site: 'https://www.airindia.com' }, { icao: 'IGO', iata: '6E', name: 'IndiGo', site: 'https://www.goindigo.in' },
  { icao: 'AXB', iata: 'IX', name: 'Air India Express', site: 'https://www.airindiaexpress.com' }, { icao: 'SEJ', iata: 'SG', name: 'SpiceJet', site: 'https://www.spicejet.com' },
  { icao: 'AKJ', iata: 'QP', name: 'Akasa Air', site: 'https://www.akasaair.com' }, { icao: 'UAE', iata: 'EK', name: 'Emirates', site: 'https://www.emirates.com' },
  { icao: 'QTR', iata: 'QR', name: 'Qatar Airways', site: 'https://www.qatarairways.com' }, { icao: 'ETD', iata: 'EY', name: 'Etihad Airways', site: 'https://www.etihad.com' },
  { icao: 'FDB', iata: 'FZ', name: 'flydubai', site: 'https://www.flydubai.com' }, { icao: 'ABY', iata: 'G9', name: 'Air Arabia', site: 'https://www.airarabia.com' },
  { icao: 'SVA', iata: 'SV', name: 'Saudia', site: 'https://www.saudia.com' }, { icao: 'THY', iata: 'TK', name: 'Turkish Airlines', site: 'https://www.turkishairlines.com' },
  { icao: 'SIA', iata: 'SQ', name: 'Singapore Airlines', site: 'https://www.singaporeair.com' }, { icao: 'MAS', iata: 'MH', name: 'Malaysia Airlines', site: 'https://www.malaysiaairlines.com' },
  { icao: 'THA', iata: 'TG', name: 'Thai Airways', site: 'https://www.thaiairways.com' }, { icao: 'CPA', iata: 'CX', name: 'Cathay Pacific', site: 'https://www.cathaypacific.com' },
  { icao: 'ANA', iata: 'NH', name: 'ANA', site: 'https://www.ana.co.jp' }, { icao: 'JAL', iata: 'JL', name: 'Japan Airlines', site: 'https://www.jal.co.jp' },
  { icao: 'KAL', iata: 'KE', name: 'Korean Air', site: 'https://www.koreanair.com' }, { icao: 'AAR', iata: 'OZ', name: 'Asiana Airlines', site: 'https://flyasiana.com' },
  { icao: 'CCA', iata: 'CA', name: 'Air China', site: 'https://www.airchina.com' }, { icao: 'CES', iata: 'MU', name: 'China Eastern', site: 'https://www.ceair.com' },
  { icao: 'CSN', iata: 'CZ', name: 'China Southern', site: 'https://www.csair.com' }, { icao: 'EVA', iata: 'BR', name: 'EVA Air', site: 'https://www.evaair.com' },
  { icao: 'CAL', iata: 'CI', name: 'China Airlines', site: 'https://www.china-airlines.com' }, { icao: 'BAW', iata: 'BA', name: 'British Airways', site: 'https://www.britishairways.com' },
  { icao: 'VIR', iata: 'VS', name: 'Virgin Atlantic', site: 'https://www.virginatlantic.com' }, { icao: 'DLH', iata: 'LH', name: 'Lufthansa', site: 'https://www.lufthansa.com' },
  { icao: 'AFR', iata: 'AF', name: 'Air France', site: 'https://www.airfrance.com' }, { icao: 'KLM', iata: 'KL', name: 'KLM', site: 'https://www.klm.com' },
  { icao: 'SWR', iata: 'LX', name: 'Swiss', site: 'https://www.swiss.com' }, { icao: 'AUA', iata: 'OS', name: 'Austrian', site: 'https://www.austrian.com' },
  { icao: 'IBE', iata: 'IB', name: 'Iberia', site: 'https://www.iberia.com' }, { icao: 'ITY', iata: 'AZ', name: 'ITA Airways', site: 'https://www.ita-airways.com' },
  { icao: 'RYR', iata: 'FR', name: 'Ryanair', site: 'https://www.ryanair.com' }, { icao: 'EZY', iata: 'U2', name: 'easyJet', site: 'https://www.easyjet.com' },
  { icao: 'WZZ', iata: 'W6', name: 'Wizz Air', site: 'https://wizzair.com' }, { icao: 'SAS', iata: 'SK', name: 'SAS', site: 'https://www.flysas.com' },
  { icao: 'FIN', iata: 'AY', name: 'Finnair', site: 'https://www.finnair.com' }, { icao: 'TAP', iata: 'TP', name: 'TAP Air Portugal', site: 'https://www.flytap.com' },
  { icao: 'AAL', iata: 'AA', name: 'American Airlines', site: 'https://www.aa.com' }, { icao: 'DAL', iata: 'DL', name: 'Delta', site: 'https://www.delta.com' },
  { icao: 'UAL', iata: 'UA', name: 'United', site: 'https://www.united.com' }, { icao: 'SWA', iata: 'WN', name: 'Southwest', site: 'https://www.southwest.com' },
  { icao: 'JBU', iata: 'B6', name: 'JetBlue', site: 'https://www.jetblue.com' }, { icao: 'ASA', iata: 'AS', name: 'Alaska Airlines', site: 'https://www.alaskaair.com' },
  { icao: 'ACA', iata: 'AC', name: 'Air Canada', site: 'https://www.aircanada.com' }, { icao: 'WJA', iata: 'WS', name: 'WestJet', site: 'https://www.westjet.com' },
  { icao: 'QFA', iata: 'QF', name: 'Qantas', site: 'https://www.qantas.com' }, { icao: 'VOZ', iata: 'VA', name: 'Virgin Australia', site: 'https://www.virginaustralia.com' },
  { icao: 'ANZ', iata: 'NZ', name: 'Air New Zealand', site: 'https://www.airnewzealand.com' }, { icao: 'ETH', iata: 'ET', name: 'Ethiopian', site: 'https://www.ethiopianairlines.com' },
  { icao: 'SAA', iata: 'SA', name: 'South African', site: 'https://www.flysaa.com' }, { icao: 'MSR', iata: 'MS', name: 'EgyptAir', site: 'https://www.egyptair.com' },
  { icao: 'RAM', iata: 'AT', name: 'Royal Air Maroc', site: 'https://www.royalairmaroc.com' }, { icao: 'AVA', iata: 'AV', name: 'Avianca', site: 'https://www.avianca.com' },
  { icao: 'GLO', iata: 'G3', name: 'GOL', site: 'https://www.voegol.com.br' }, { icao: 'AZU', iata: 'AD', name: 'Azul', site: 'https://www.voeazul.com.br' },
  { icao: 'AMX', iata: 'AM', name: 'Aeromexico', site: 'https://www.aeromexico.com' }, { icao: 'FDX', iata: 'FX', name: 'FedEx' },
  { icao: 'UPS', iata: '5X', name: 'UPS' },
]

const byIcao = new Map(airlines.map((a) => [a.icao, a]))
const byIata = new Map(airlines.map((a) => [a.iata, a]))

export const callsignPrefix = (callsign: string | null) => (callsign ? /^([A-Z]{3})\d/.exec(callsign)?.[1] ?? null : null)
export const airlineFromCallsign = (callsign: string): string | null => byIcao.get(callsignPrefix(callsign) ?? '')?.name ?? null
export const airlineByIcao = (icao: string | null) => (icao ? byIcao.get(icao) ?? null : null)
export const airlineByIata = (iata: string) => byIata.get(iata) ?? null
const byName = new Map(airlines.map((a) => [a.name.toLowerCase(), a]))
export const airlineByName = (name: string | null) => (name ? byName.get(name.toLowerCase()) ?? null : null)

export function searchAirlines(query: string, pool: Airline[] = airlines, limit = 8): Airline[] {
  const q = query.trim().toLowerCase()
  if (!q) return pool.slice(0, limit)
  return pool
    .filter((a) => a.name.toLowerCase().includes(q) || a.iata.toLowerCase() === q || a.icao.toLowerCase() === q)
    .slice(0, limit)
}