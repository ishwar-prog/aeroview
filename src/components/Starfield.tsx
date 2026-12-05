import { useEffect, useRef } from 'react'

// Canvas starfield: slow-drifting, twinkling stars. Stops when the tab is hidden
// and renders a single static frame when the user prefers reduced motion.
export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    type Star = { x: number; y: number; r: number; v: number; p: number }
    let stars: Star[] = []

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(220, (w * h) / 9000))
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.2 + 0.3, v: Math.random() * 0.12 + 0.02, p: Math.random() * Math.PI * 2,
      }))
    }

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        if (!reduce) { s.x -= s.v; if (s.x < 0) s.x = w }
        ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t / 900 + s.p)
        ctx.fillStyle = '#dfe8ff'
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill()
      }
      if (!reduce && !document.hidden) raf = requestAnimationFrame(draw)
    }

    const onVis = () => { if (!document.hidden && !reduce) raf = requestAnimationFrame(draw) }
    resize(); raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />
}