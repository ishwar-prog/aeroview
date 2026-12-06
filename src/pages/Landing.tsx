import { useNavigate } from 'react-router-dom'
import { GlassButton, GlassCard } from '@zakisheriff/liquid-glass'
import Starfield from '@/components/Starfield'
import { ScrollGlobe, type ScrollGlobeSection } from '@/components/ui/scroll-globe'

export default function Landing() {
  const navigate = useNavigate()
  const enter = () => navigate('/dashboard')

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
    <>
      <Starfield />
      <header className="fixed top-4 left-4 right-4 z-40 mx-auto max-w-6xl pointer-events-none">
        <GlassCard
          variant="clear"
          intensity={5}
          radius="9999px"
          padding="8px 16px"
          className="pointer-events-auto flex items-center justify-between"
        >
          <span className="font-display text-base font-bold tracking-tight text-foreground pl-1">
            AEROVIEW
          </span>
          <GlassButton variant="tinted" tint="#ffb020" size="sm" onClick={enter}>
            Open Dashboard
          </GlassButton>
        </GlassCard>
      </header>
      <ScrollGlobe sections={sections} className="bg-transparent" />
    </>
  )
}