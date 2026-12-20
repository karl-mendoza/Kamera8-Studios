import '@fontsource-variable/geist'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/globals.css'

import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import SiteEntry from './components/SiteEntry'

const App = lazy(() => import('./App'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SiteEntry>
      <Suspense fallback={<p role="status" className="p-8">Opening portfolio…</p>}>
        <App />
      </Suspense>
    </SiteEntry>
  </StrictMode>,
)
