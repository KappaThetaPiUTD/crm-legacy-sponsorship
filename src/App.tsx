import { Routes, Route, Link } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Companies from './pages/Companies'
import CompanyDetail from './pages/CompanyDetail'
import Pipeline from './pages/Pipeline'
import Partnerships from './pages/Partnerships'
import FollowUps from './pages/FollowUps'
import Activity from './pages/Activity'
import Members from './pages/Members'
import Settings from './pages/Settings'
import LoginPage from './pages/LoginPage'
import RequireAuth from './auth/RequireAuth'
import StoreGate from './store/StoreGate'

function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-medium">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-sm font-medium text-green-700 hover:underline">Back to the dashboard</Link>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage key="login" mode="login" />} />
      <Route path="/signup" element={<LoginPage key="signup" mode="signup" />} />
      <Route path="/forgot-password" element={<LoginPage key="forgot" mode="forgot" />} />
      <Route path="/reset-password" element={<LoginPage key="reset" mode="reset" />} />

      <Route element={<RequireAuth><StoreGate><Layout /></StoreGate></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="companies" element={<Companies />} />
        <Route path="companies/:id" element={<CompanyDetail />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="partnerships" element={<Partnerships />} />
        <Route path="follow-ups" element={<FollowUps />} />
        <Route path="activity" element={<Activity />} />
        <Route path="members" element={<Members />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
