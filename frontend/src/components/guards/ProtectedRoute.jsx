import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ children, permission = null }) {
  const { isAuthenticated, loading, sessionExpired, hasPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading RestroCore RMS...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath = sessionExpired ? '/login?reason=session_expired' : '/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (permission && !hasPermission(permission)) {
    return <Navigate to="/unauthorized" state={{ requiredPermission: permission }} replace />;
  }

  return children;
}
