import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/index.css'
import { App } from './app/App'
import { initLocale } from './shared/locale'

initLocale()

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
