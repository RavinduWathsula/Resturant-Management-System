import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui';

export function UnauthorizedPage() {
  const { user, defaultRoute } = useAuth();
  const location = useLocation();
  const requiredPermission = location.state?.requiredPermission;

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Access Restricted (403)</h1>
          <p className="text-sm text-slate-600 mt-2">
            Your current role (<span className="font-semibold text-slate-900">{user?.role?.name || 'Staff'}</span>) does not have permission to view this page.
          </p>
          {requiredPermission && (
            <p className="text-xs text-slate-400 mt-2 font-mono">
              Required: {Array.isArray(requiredPermission) ? requiredPermission.join(', ') : requiredPermission}
            </p>
          )}
        </div>
        <div className="pt-2">
          <Link to={defaultRoute}>
            <Button variant="primary">
              <ArrowLeft className="w-4 h-4" />
              Return to My Dashboard
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
