import '@fontsource-variable/geist/index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import Harness from './prototype/Harness'
import './styles.css'

const params = new URLSearchParams(location.search)
const framed = params.has('cadre')
document.documentElement.dataset.verre = params.get('verre') === 'doux' ? 'doux' : 'fort'

if (framed) {
  document.documentElement.classList.add('cadre')
  window.addEventListener('message', (event) => {
    if (event.origin === location.origin && (event.data?.verre === 'doux' || event.data?.verre === 'fort')) {
      document.documentElement.dataset.verre = event.data.verre
    }
  })
}

if (import.meta.env.PROD) {
  // Mode hors ligne : le service worker garde l'appli et se met à jour tout seul.
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))

  // Appli installée : on demande au navigateur de ne jamais effacer les données locales.
  const installed = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone
  if (installed) void navigator.storage?.persist?.()
}

// Vitrine téléphone et PC : seulement pendant le développement, sur un écran avec souris.
const showHarness = import.meta.env.DEV && !framed && window.matchMedia('(pointer: fine)').matches

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>{showHarness ? <Harness /> : <App />}</ErrorBoundary>
  </StrictMode>,
)
