import { createRoot } from 'react-dom/client'
import './index.css'
import App, { syncUrlView } from './App'
import { boot } from './state'
import { initCaps } from './lib/claude'
import { registerPwa } from './lib/pwa'

syncUrlView()
createRoot(document.getElementById('root')!).render(<App />)
initCaps()
boot()
registerPwa().catch(error => console.warn('service worker', error))
