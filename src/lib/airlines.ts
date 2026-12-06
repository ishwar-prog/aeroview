// Airline lookup from the 3-letter ICAO prefix of a callsign (e.g. AIC306 -> Air India).
const names: Record<string, string> = {
  AIC: 'Air India', IGO: 'IndiGo', AXB: 'Air India Express', VTI: 'Vistara', SEJ: 'SpiceJet', UAE: 'Emirates',
  QTR: 'Qatar Airways', ETD: 'Etihad', SIA: 'Singapore Airlines', ANA: 'ANA', JAL: 'Japan Airlines',
  CPA: 'Cathay Pacific', BAW: 'British Airways', DLH: 'Lufthansa', AFR: 'Air France', KLM: 'KLM',
  THY: 'Turkish Airlines', QFA: 'Qantas', DAL: 'Delta', UAL: 'United', AAL: 'American Airlines',
  SWA: 'Southwest', RYR: 'Ryanair', EZY: 'easyJet', ACA: 'Air Canada', SWR: 'Swiss', FDX: 'FedEx', UPS: 'UPS',
}

export function airlineFromCallsign(callsign: string): string | null {
  const m = /^([A-Z]{3})\d/.exec(callsign)
  return m ? (names[m[1]] ?? null) : null
}