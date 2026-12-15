import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Landing from './pages/Landing'
import { loadDashboard } from './lib/navigation'

const Dashboard = lazy(loadDashboard)

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="h-full bg-night" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/dashboard" element={<Dashboard />} />
          {/* Unknown addresses go home instead of showing a blank page. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}