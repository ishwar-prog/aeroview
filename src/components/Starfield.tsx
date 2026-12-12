import { useEffect, useRef } from 'react'

// Subtle natural starlight tints (mostly crisp white, with occasional cool/warm stars)
const STAR_COLORS = ['#ffffff', '#ffffff', '#ffffff', '#e6efff', '#fff4dc']

// Canvas starfield: pure black space with multi-depth, twinkling stars.
// Pauses when the tab is hidden and renders a static frame if reduced motion is preferred.
export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    type Star = {
      x: number
      y: number
      r: number
      v: number
      baseAlpha: number
      twinkleAmp: number
      twinkleSpeed: number
      phase: number
      color: string
      glow: boolean
    }
    let stars: Star[] = []

    const resize = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.round(Math.min(380, (w * h) / 4800))
      stars = Array.from({ length: count }, () => {
        const roll = Math.random()
        const isBright = roll > 0.92
        const isMedium = roll > 0.65 && !isBright
        const r = isBright
          ? Math.random() * 0.7 + 1.25
          : isMedium
            ? Math.random() * 0.45 + 0.7
            : Math.random() * 0.45 + 0.25

        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r,
          v: (isBright ? 0.09 : isMedium ? 0.045 : 0.018) * (0.6 + Math.random() * 0.8),
          baseAlpha: isBright ? 0.8 : isMedium ? 0.55 : 0.3,
          twinkleAmp: isBright ? 0.2 : isMedium ? 0.25 : 0.18,
          twinkleSpeed: 700 + Math.random() * 1400,
          phase: Math.random() * Math.PI * 2,
          color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
          glow: isBright,
        }
      })
    }

    const draw = (t: number) => {
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, w, h)

      for (const s of stars) {
        if (!reduce) {
          s.x -= s.v
          if (s.x < -4) s.x = w + 4
        }

        const alpha = Math.max(
          0.08,
          Math.min(1, s.baseAlpha + s.twinkleAmp * Math.sin(t / s.twinkleSpeed + s.phase)),
        )

        if (s.glow) {
          ctx.globalAlpha = alpha * 0.22
          ctx.fillStyle = s.color
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r * 2.6, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.globalAlpha = alpha
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalAlpha = 1
      if (!reduce && !document.hidden) raf = requestAnimationFrame(draw)
    }

    const start = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !reduce) raf = requestAnimationFrame(draw)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
    }
    const onVis = () => {
      if (document.hidden) stop()
      else start()
    }
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) start()
    }
    resize()
    raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    window.addEventListener('pagehide', stop)
    window.addEventListener('pageshow', onPageShow)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      stop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('pageshow', onPageShow)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full bg-black" />
}
