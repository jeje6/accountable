import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { PageHeader } from './components/PageHeader'
import { Sidebar } from './components/Sidebar'
import { Toaster } from './components/toast'
import { ContactPage } from './features/contacts/ContactPage'
import { ContactsPage } from './features/contacts/ContactsPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { DealPage } from './features/deals/DealPage'
import { DealsPage } from './features/deals/DealsPage'
import { OrganizationPage } from './features/organizations/OrganizationPage'
import { OrganizationsPage } from './features/organizations/OrganizationsPage'
import { PipelinePage } from './features/pipeline/PipelinePage'
import { queryClient } from './queryClient'

function NotFound() {
  return (
    <>
      <PageHeader title="Page introuvable" />
      <Link to="/" className="btn quiet">
        Retour au tableau de bord
      </Link>
    </>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Sans transition : la recherche, gardée dans l'adresse, suit chaque frappe. */}
      <BrowserRouter useTransitions={false}>
        <Sidebar />
        <main className="main">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/organisations" element={<OrganizationsPage />} />
            <Route path="/organisations/:id" element={<OrganizationPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/contacts/:id" element={<ContactPage />} />
            <Route path="/affaires" element={<DealsPage />} />
            <Route path="/affaires/:id" element={<DealPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
