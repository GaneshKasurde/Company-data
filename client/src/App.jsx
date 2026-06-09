import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Leads from './pages/Leads'
import Clients, { ClientDetail } from './pages/Clients'
import CompanyInfo from './pages/CompanyInfo'
import CompanyDetail from './pages/CompanyDetail'
import ServiceRequests from './pages/ServiceRequests'
import FormGeneration from './pages/FormGeneration'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import UserManagement from './pages/UserManagement'
import Roles from './pages/Roles'
import AuditLogs from './pages/AuditLogs'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/clients/:id" element={<ClientDetail />} />
        <Route path="/service-requests" element={<ServiceRequests />} />
        <Route path="/companies" element={<CompanyInfo />} />
        <Route path="/companies/:id" element={<CompanyDetail />} />
        <Route path="/forms" element={<FormGeneration />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/users" element={<UserManagement />} />
        <Route path="/roles" element={<Roles />} />
        <Route path="/audit-logs" element={<AuditLogs />} />
      </Route>
    </Routes>
  )
}
