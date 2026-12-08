// Major airlines, keyed by the 3-letter ICAO prefix that appears at the start of ADS-B callsigns (AIC306 = Air India 306).
export interface Airline {
  icao: string
  iata: string
  name: string
}

export const airlines: Airline[] = [
  { icao: 'AIC', iata: 'AI', name: 'Air India' }, { icao: 'IGO', iata: '6E', name: 'IndiGo' },
  { icao: 'AXB', iata: 'IX', name: 'Air India Express' }, { icao: 'SEJ', iata: 'SG', name: 'SpiceJet' },
  { icao: 'AKJ', iata: 'QP', name: 'Akasa Air' }, { icao: 'UAE', iata: 'EK', name: 'Emirates' },
  { icao: 'QTR', iata: 'QR', name: 'Qatar Airways' }, { icao: 'ETD', iata: 'EY', name: 'Etihad Airways' },
  { icao: 'FDB', iata: 'FZ', name: 'flydubai' }, { icao: 'ABY', iata: 'G9', name: 'Air Arabia' },
  { icao: 'SVA', iata: 'SV', name: 'Saudia' }, { icao: 'THY', iata: 'TK', name: 'Turkish Airlines' },
  { icao: 'SIA', iata: 'SQ', name: 'Singapore Airlines' }, { icao: 'MAS', iata: 'MH', name: 'Malaysia Airlines' },
  { icao: 'THA', iata: 'TG', name: 'Thai Airways' }, { icao: 'CPA', iata: 'CX', name: 'Cathay Pacific' },
  { icao: 'ANA', iata: 'NH', name: 'ANA' }, { icao: 'JAL', iata: 'JL', name: 'Japan Airlines' },
  { icao: 'KAL', iata: 'KE', name: 'Korean Air' }, { icao: 'AAR', iata: 'OZ', name: 'Asiana Airlines' },
  { icao: 'CCA', iata: 'CA', name: 'Air China' }, { icao: 'CES', iata: 'MU', name: 'China Eastern' },
  { icao: 'CSN', iata: 'CZ', name: 'China Southern' }, { icao: 'EVA', iata: 'BR', name: 'EVA Air' },
  { icao: 'CAL', iata: 'CI', name: 'China Airlines' }, { icao: 'BAW', iata: 'BA', name: 'British Airways' },
  { icao: 'VIR', iata: 'VS', name: 'Virgin Atlantic' }, { icao: 'DLH', iata: 'LH', name: 'Lufthansa' },
  { icao: 'AFR', iata: 'AF', name: 'Air France' }, { icao: 'KLM', iata: 'KL', name: 'KLM' },
  { icao: 'SWR', iata: 'LX', name: 'Swiss' }, { icao: 'AUA', iata: 'OS', name: 'Austrian' },
  { icao: 'IBE', iata: 'IB', name: 'Iberia' }, { icao: 'ITY', iata: 'AZ', name: 'ITA Airways' },
  { icao: 'RYR', iata: 'FR', name: 'Ryanair' }, { icao: 'EZY', iata: 'U2', name: 'easyJet' },
  { icao: 'WZZ', iata: 'W6', name: 'Wizz Air' }, { icao: 'SAS', iata: 'SK', name: 'SAS' },
  { icao: 'FIN', iata: 'AY', name: 'Finnair' }, { icao: 'TAP', iata: 'TP', name: 'TAP Air Portugal' },
  { icao: 'AAL', iata: 'AA', name: 'American Airlines' }, { icao: 'DAL', iata: 'DL', name: 'Delta' },
  { icao: 'UAL', iata: 'UA', name: 'United' }, { icao: 'SWA', iata: 'WN', name: 'Southwest' },
  { icao: 'JBU', iata: 'B6', name: 'JetBlue' }, { icao: 'ASA', iata: 'AS', name: 'Alaska Airlines' },
  { icao: 'ACA', iata: 'AC', name: 'Air Canada' }, { icao: 'WJA', iata: 'WS', name: 'WestJet' },
  { icao: 'QFA', iata: 'QF', name: 'Qantas' }, { icao: 'VOZ', iata: 'VA', name: 'Virgin Australia' },
  { icao: 'ANZ', iata: 'NZ', name: 'Air New Zealand' }, { icao: 'ETH', iata: 'ET', name: 'Ethiopian' },
  { icao: 'SAA', iata: 'SA', name: 'South African' }, { icao: 'MSR', iata: 'MS', name: 'EgyptAir' },
  { icao: 'RAM', iata: 'AT', name: 'Royal Air Maroc' }, { icao: 'AVA', iata: 'AV', name: 'Avianca' },
  { icao: 'GLO', iata: 'G3', name: 'GOL' }, { icao: 'AZU', iata: 'AD', name: 'Azul' },
  { icao: 'AMX', iata: 'AM', name: 'Aeromexico' }, { icao: 'FDX', iata: 'FX', name: 'FedEx' },
  { icao: 'UPS', iata: '5X', name: 'UPS' },
]

const byIcao = new Map(airlines.map((a) => [a.icao, a]))
const byIata = new Map(airlines.map((a) => [a.iata, a]))

export const callsignPrefix = (callsign: string | null) => (callsign ? /^([A-Z]{3})\d/.exec(callsign)?.[1] ?? null : null)
export const airlineFromCallsign = (callsign: string): string | null => byIcao.get(callsignPrefix(callsign) ?? '')?.name ?? null
export const airlineByIcao = (icao: string | null) => (icao ? byIcao.get(icao) ?? null : null)
export const airlineByIata = (iata: string) => byIata.get(iata) ?? null

export function searchAirlines(query: string, pool: Airline[] = airlines, limit = 8): Airline[] {
  const q = query.trim().toLowerCase()
  if (!q) return pool.slice(0, limit)
  return pool
    .filter((a) => a.name.toLowerCase().includes(q) || a.iata.toLowerCase() === q || a.icao.toLowerCase() === q)
    .slice(0, limit)
}