import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function ProtectedRoute({ requiredRole }) {
  const { currentUser, isAuthenticated, isLoading, authError, refreshUser } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-sm text-[#737373] dark:text-[#A1A1AA]">
        Checking your session...
      </div>
    );
  }

  if (authError) {
    return (
      <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 px-4 text-sm">
        <p role="alert" className="text-red-700 dark:text-red-300">{authError}</p>
        <button
          type="button"
          onClick={refreshUser}
          className="rounded-lg border border-[#ECECE8] dark:border-[#27272A] px-4 py-2"
        >
          Retry session check
        </button>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Unregistered visitors must register/sign in first to write or access dashboard
    const targetPath = location.pathname + location.search;
    const redirectUrl = `/signup?redirect=${encodeURIComponent(targetPath)}&notice=register_required`;

    return <Navigate to={redirectUrl} state={{ from: location }} replace />;
  }

  // If a specific role like 'admin' is required
  if (requiredRole && requiredRole === 'admin' && currentUser?.role?.toLowerCase() !== 'admin') {
    return <Navigate to="/login?notice=admin_required" replace />;
  }

  return <Outlet />;
}
