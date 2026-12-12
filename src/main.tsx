import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { setGlassQuality } from '@zakisheriff/liquid-glass'
import App from './App'
import '@zakisheriff/liquid-glass/styles.css'
import './index.css'

// Keep resting glass surfaces GPU-composited over live 60fps WebGL/canvas layers; lenses still refract interactively.
setGlassQuality('low')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
