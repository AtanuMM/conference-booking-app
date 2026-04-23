import { Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import Spinner from './components/Spinner.jsx';

function Protected({ children }) {
  const { status } = useAuth();
  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-6 w-6 text-indigo-600" />
      </div>
    );
  }
  if (status !== 'authenticated') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { status } = useAuth();
  return (
    <Routes>
      <Route
        path="/"
        element={status === 'authenticated' ? <Navigate to="/dashboard" replace /> : <LandingPage />}
      />
      <Route
        path="/dashboard"
        element={
          <Protected>
            <DashboardPage />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
