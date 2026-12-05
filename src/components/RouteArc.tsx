// Hero visual: a Mumbai → Tokyo arc with a plane travelling along it (SVG + SMIL, no JS loop).
export default function RouteArc() {
  const d = 'M 70 250 Q 330 20 590 130'
  return (
    <svg viewBox="0 0 660 320" className="w-full max-w-2xl" role="img" aria-label="Flight route from Mumbai to Tokyo">
      <path d={d} fill="none" stroke="#1f2b4d" strokeWidth="2" />
      <path d={d} fill="none" stroke="#5bd6ff" strokeWidth="2" strokeDasharray="6 10" opacity=".8" />
      <circle cx="70" cy="250" r="5" fill="#ffb020" />
      <circle cx="590" cy="130" r="5" fill="#ffb020" />
      <text x="70" y="278" fill="#aab6d6" fontSize="14" textAnchor="middle">BOM Mumbai</text>
      <text x="590" y="158" fill="#aab6d6" fontSize="14" textAnchor="middle">HND Tokyo</text>
      <path d="M0-9 L4-2 L13 2 L13 4 L4 2 L3 8 L6 10 L6 11 L0 10 L-6 11 L-6 10 L-3 8 L-4 2 L-13 4 L-13 2 L-4-2 Z" fill="#ffb020">
        <animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path={d} />
      </path>
    </svg>
  )
}