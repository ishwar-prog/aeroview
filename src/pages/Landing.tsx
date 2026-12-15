import { useEffect } from 'react'
import { GlassButton } from '@zakisheriff/liquid-glass'
import AeroLogo from '@/components/AeroLogo'
import Starfield from '@/components/Starfield'
import { ScrollGlobe, type ScrollGlobeSection } from '@/components/ui/scroll-globe'
import { loadDashboard, useSmoothNavigate } from '@/lib/navigation'

export default function Landing() {
  const navigate = useSmoothNavigate()
  const enter = () => navigate('/dashboard')

  // Prefetch the Dashboard chunk during browser idle time so entering is instant without blocking initial load.
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => void loadDashboard(), { timeout: 2500 })
      return () => win.cancelIdleCallback?.(id)
    }
    const t = window.setTimeout(() => void loadDashboard(), 1500)
    return () => window.clearTimeout(t)
  }, [])

  const sections: ScrollGlobeSection[] = [
    {
      id: 'hero',
      badge: 'Welcome',
      title: 'The world,',
      subtitle: 'seen through flight.',
      description: 'AEROVIEW shows every flight in the sky on one interactive globe. Search a route, pick a flight, follow it live.',
      align: 'left',
      actions: [
        { label: 'Enter the flight dashboard', variant: 'primary', onClick: enter },
        { label: 'See what it does', variant: 'secondary', onClick: () => document.getElementById('live')?.scrollIntoView({ behavior: 'smooth' }) },
      ],
    },
    {
      id: 'live',
      badge: 'Live tracking',
      title: 'Every aircraft, in real time',
      description: 'Altitude, speed, heading and position for planes in the air right now. Spin the globe, zoom into a region, tap an aircraft to follow it.',
      align: 'center',
    },
    {
      id: 'discover',
      badge: 'Discover',
      title: 'Find your flight',
      subtitle: 'Mumbai to Tokyo, or anywhere',
      description: 'Search by route, flight number or airline. See every airline flying a route, or filter down to your favourite.',
      align: 'left',
      features: [
        { title: 'Search by route, flight or airline', description: 'Pick a route like Mumbai to Tokyo and see every airline that flies it.' },
        { title: 'Clear flight status', description: 'Scheduled, airborne, landed, delayed or cancelled, with timings and ETA.' },
        { title: 'Favourites without an account', description: 'Your saved flights and airlines stay in your browser. No sign-up.' },
      ],
    },
    {
      id: 'go',
      badge: 'Takeoff',
      title: 'Ready when you are',
      subtitle: 'Book on the airline’s own site',
      description: 'Explore on AEROVIEW, then continue to the airline or booking partner to buy your ticket.',
      align: 'center',
      actions: [{ label: 'Enter the flight dashboard', variant: 'primary', onClick: enter }],
    },
  ]

  return (
    <div className="page-enter">
      <Starfield />
      <header className="pointer-events-none fixed top-4 left-4 right-4 z-40 mx-auto flex max-w-6xl items-center justify-between gap-3">
        <GlassButton variant="glass" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="pointer-events-auto" aria-label="AEROVIEW home">
          <AeroLogo />
        </GlassButton>
        <GlassButton
          variant="tinted"
          tint="#ffb020"
          size="sm"
          onClick={enter}
          onPointerEnter={() => void loadDashboard()}
          onFocus={() => void loadDashboard()}
          className="pointer-events-auto"
        >
          Open Dashboard
        </GlassButton>
      </header>
      <ScrollGlobe sections={sections} className="bg-transparent" />
      <footer className="relative z-30 px-4 pb-6 pt-2 text-center text-[11px] text-mist/60">
        Live positions: OpenSky Network · Schedules: aviationstack · Airports: OurAirports · Map: Natural Earth · AEROVIEW does not sell tickets
      </footer>
    </div>
  )
}