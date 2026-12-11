import { useStored } from './storage'

// Dashboard settings remembered between visits (globe style, rotation, glow).

export interface Preferences {
  mode: number // index into the globe styles
  autoRotate: boolean
  rotateSpeed: number
  atmosphere: boolean
}

export const defaultPreferences: Preferences = { mode: 0, autoRotate: true, rotateSpeed: 0.3, atmosphere: true }

export function parsePreferences(raw: unknown): Preferences {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const d = defaultPreferences
  const speed = typeof o.rotateSpeed === 'number' && Number.isFinite(o.rotateSpeed) ? Math.min(2, Math.max(0, o.rotateSpeed)) : d.rotateSpeed
  return {
    mode: o.mode === 0 || o.mode === 1 || o.mode === 2 ? o.mode : d.mode,
    autoRotate: typeof o.autoRotate === 'boolean' ? o.autoRotate : d.autoRotate,
    rotateSpeed: speed,
    atmosphere: typeof o.atmosphere === 'boolean' ? o.atmosphere : d.atmosphere,
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useStored<Preferences>('preferences', parsePreferences)
  const update = (patch: Partial<Preferences>) => setPrefs((p) => ({ ...p, ...patch }))
  return { prefs, update }
}