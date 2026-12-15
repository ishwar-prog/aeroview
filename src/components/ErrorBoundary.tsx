import { Component, type ReactNode } from 'react'

// Last line of defence: if anything in the app throws while rendering (or WebGL isn't available on the device),
// show a clear message with a reload button instead of a blank page.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('[app]', error instanceof Error ? error.message : 'render error')
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid h-full place-items-center bg-night p-6 text-center">
        <div className="max-w-sm space-y-4">
          <h1 className="font-display text-xl font-bold text-foreground">Something went wrong</h1>
          <p className="text-sm text-mist">
            The page hit an unexpected problem. This can happen if your browser has 3D graphics (WebGL) turned off. Reloading usually fixes it.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Reload
          </button>
        </div>
      </div>
    )
  }
}