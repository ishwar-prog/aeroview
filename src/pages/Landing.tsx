import { Link } from 'react-router-dom'
import Starfield from '../components/Starfield'
import RouteArc from '../components/RouteArc'

const features = [
  { t: 'Live aircraft on a 3D globe', d: 'Watch planes move in real time across the world, or zoom into one region.' },
  { t: 'Search any flight', d: 'Find a flight by number, airline or route, like Mumbai to Tokyo, and see every option.' },
  { t: 'Clear flight status', d: 'Scheduled, airborne, landed, delayed or cancelled, with times and ETA.' },
  { t: 'Live telemetry', d: 'Altitude, speed, heading and position for any aircraft in the air.' },
  { t: 'Favourite airlines and flights', d: 'Saved in your browser. No account, no sign-up.' },
  { t: 'Book on the airline’s site', d: 'We show you the flights, then send you to the airline or booking partner to buy.' },
]

export default function Landing() {
  return (
    <div className="relative min-h-full overflow-x-hidden">
      <Starfield />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="font-display text-xl font-bold tracking-tight">AEROVIEW</span>
        <Link to="/dashboard" className="rounded-full border border-line px-4 py-2 text-sm text-mist hover:text-white">Open dashboard</Link>
      </header>
      <main className="relative z-10">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 pb-16 pt-10 lg:grid-cols-2 lg:pt-20">
          <div>
            <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl">The world, seen through flight.</h1>
            <p className="mt-6 max-w-md text-lg text-mist">AEROVIEW shows every flight in the sky on one interactive globe. Search a route, pick a flight, follow it live.</p>
            <Link to="/dashboard" className="mt-8 inline-block rounded-full bg-amber px-7 py-3.5 font-semibold text-night transition hover:brightness-110">Enter the flight dashboard</Link>
          </div>
          <div className="flex justify-center"><RouteArc /></div>
        </section>
        <section className="mx-auto max-w-6xl px-6 pb-24">
          <h2 className="font-display text-2xl font-bold">What you can do</h2>
          <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.t} className="border-t border-line pt-4">
                <dt className="font-semibold">{f.t}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-mist">{f.d}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  )
}