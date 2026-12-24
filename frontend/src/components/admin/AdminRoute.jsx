import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../context/useAuth';
import './admin.css';

export default function AdminRoute({ children }) {
  const { user, loading, logoutPending, sessionError } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="adm-state" style={{ minHeight: '100vh' }} role="status" aria-live="polite">
        <div className="adm-spinner" aria-hidden="true" />
        <p>Verifying administrator session…</p>
      </div>
    );
  }

  if (logoutPending) {
    return (
      <div className="adm-state" style={{ minHeight: '100vh' }} role="status">
        <div className="adm-spinner" aria-hidden="true" />
        <p>Signing out…</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <section className="adm-notfound" role="alert">
        <span className="adm-notfound-code">SESSION ERROR</span>
        <h1>Session could not be restored</h1>
        <p>{sessionError}</p>
        <button type="button" className="adm-btn adm-btn-primary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </section>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (user.role !== 'admin') {
    const safeRole = user.role === 'provider' ? 'provider' : 'customer';
    return <Navigate to={`/dashboard/${safeRole}`} replace />;
  }

  return children;
}
