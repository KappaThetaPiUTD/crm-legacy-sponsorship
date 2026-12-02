import { Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './lib/store';
import Layout from './components/Layout';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Companies from './pages/Companies';
import CompanyProfile from './pages/CompanyProfile';
import Pipeline from './pages/Pipeline';
import Partnerships from './pages/Partnerships';
import FollowUps from './pages/FollowUps';
import Activity from './pages/Activity';
import Members from './pages/Members';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

export default function App() {
  const { session, membership } = useStore();

  // 1. Not signed in → login
  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  // 2. Signed in but not in an org yet → create or join one
  if (!membership) {
    return (
      <Routes>
        <Route path="*" element={<Onboarding />} />
      </Routes>
    );
  }

  // 3. The app
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="companies" element={<Companies />} />
        <Route path="companies/:id" element={<CompanyProfile />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="partnerships" element={<Partnerships />} />
        <Route path="follow-ups" element={<FollowUps />} />
        <Route path="activity" element={<Activity />} />
        <Route path="members" element={<Members />} />
        <Route path="settings" element={<Settings />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="join" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
