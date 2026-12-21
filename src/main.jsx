import '@fontsource-variable/geist'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/globals.css'

import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import SiteEntry from './components/SiteEntry'
import { AppLoading } from './components/layout/AppLoading'
import { I18nProvider } from './i18n/I18nProvider'

// eslint-disable-next-line react/only-export-components -- lazy root routes are intentionally defined here.
const App = lazy(() => import('./App'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nProvider>
      <SiteEntry>
        <Suspense fallback={<AppLoading />}>
          <App />
        </Suspense>
      </SiteEntry>
    </I18nProvider>
  </StrictMode>,
)
