import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AppLayout } from '@/components/AppLayout';
import { LoadingState } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import type { GroupRole } from '@/types/api.types';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: GroupRole[];
}) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5faf6] p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying your session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && user?.role && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5faf6] p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Loading Chama Tracker..." />
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
