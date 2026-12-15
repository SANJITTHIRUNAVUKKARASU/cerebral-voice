import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Layout } from './components/Layout';
import { AlertsPage } from './pages/AlertsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DebugPlaybookPage } from './pages/DebugPlaybookPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SessionDetailPage } from './pages/SessionDetailPage';
import { SystemStatusPage } from './pages/SystemStatusPage';

function RequireAuth({ children }: { children: ReactNode }) {
  const token = localStorage.getItem('cv_auth_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RedirectIfAuth({ children }: { children: ReactNode }) {
  const token = localStorage.getItem('cv_auth_token');
  if (token) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            <RedirectIfAuth>
              <LoginPage />
            </RedirectIfAuth>
          }
        />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/sessions/:id" element={<SessionDetailPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/evaluation" element={<EvaluationPage />} />
          <Route path="/status" element={<SystemStatusPage />} />
          <Route path="/docs" element={<DocumentationPage />} />
          <Route path="/debug" element={<DebugPlaybookPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
