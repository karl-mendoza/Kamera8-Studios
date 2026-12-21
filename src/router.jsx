import { createBrowserRouter } from 'react-router'
import { SiteLayout } from '@/components/layout/SiteLayout'
import { AboutPage, ContactPage, DisclaimerPage, EngagementsPage, NotFoundPage, PrivacyPolicyPage, WeddingsPage, WorkPage } from '@/pages'
import Home from '@/pages/Home'
import { RouteError } from '@/pages/RouteError'

/** Route tree — exported separately so tests can mount it in a memory router. */
export const routes = [
  {
    path: '/',
    element: <SiteLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'weddings', element: <WeddingsPage /> },
      { path: 'engagements', element: <EngagementsPage /> },
      { path: 'work', element: <WorkPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'disclaimer', element: <DisclaimerPage /> },
      { path: 'privacy-policy', element: <PrivacyPolicyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const createAppRouter = () =>
  createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/' })
