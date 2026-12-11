import { useEffect, useRef, useState } from 'react'

// Browser-only storage for favourites and preferences. Nothing here is sent to a server.
// Stored data is treated as untrusted input: it can be edited by the user, corrupted, or written by an older
// version of the app, so every read goes through a parser that returns a safe, well-formed value.

const PREFIX = 'aeroview:v1:'

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    return raw === null ? undefined : JSON.parse(raw)
  } catch {
    return undefined // blocked storage or invalid JSON
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // private mode or quota exceeded: the app keeps working, the data just won't persist
  }
}

// Like useState, but remembered across visits (and kept in sync between open tabs).
// `parse` must accept anything (including undefined) and return a valid value.
export function useStored<T>(key: string, parse: (raw: unknown) => T): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => parse(read(key)))
  const latest = useRef(value)
  const dirty = useRef(false)
  latest.current = value

  // Debounced write, so dragging a slider doesn't hammer storage.
  useEffect(() => {
    if (!dirty.current) return
    const t = window.setTimeout(() => {
      write(key, value)
      dirty.current = false
    }, 200)
    return () => window.clearTimeout(t)
  }, [key, value])

  // Flush a pending write if the page is left or the component goes away.
  useEffect(() => {
    const flush = () => {
      if (dirty.current) write(key, latest.current)
      dirty.current = false
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [key])

  // Another tab changed it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFIX + key) setValue(parse(read(key)))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const set = (next: T | ((prev: T) => T)) => {
    dirty.current = true
    setValue(next)
  }
  return [value, set]
}