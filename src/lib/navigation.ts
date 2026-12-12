import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

let dashboardPromise: Promise<typeof import('@/pages/Dashboard')> | null = null
let dashboardReady = false

export function loadDashboard() {
  if (!dashboardPromise) {
    dashboardPromise = import('@/pages/Dashboard').then((mod) => {
      dashboardReady = true
      return mod
    })
  }
  return dashboardPromise
}

export function useSmoothNavigate() {
  const navigate = useNavigate()

  return useCallback(
    (to: string) => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const doc = document as Document & { startViewTransition?: (cb: () => void) => void }
      const readyForViewTransition = to !== '/dashboard' || dashboardReady

      if (!reduced && readyForViewTransition && typeof doc.startViewTransition === 'function') {
        doc.startViewTransition(() => navigate(to))
        return
      }
      navigate(to)
    },
    [navigate],
  )
}
