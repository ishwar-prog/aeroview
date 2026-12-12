import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing'
import { loadDashboard } from './lib/navigation'

const Dashboard = lazy(loadDashboard)

export default function App() {
  return (
    <Suspense fallback={<div className="h-full bg-night" />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </Suspense>
  )
}
