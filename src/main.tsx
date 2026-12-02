import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { boot } from './state'
import { initCaps } from './lib/claude'

createRoot(document.getElementById('root')!).render(<App />)
initCaps()
boot()
