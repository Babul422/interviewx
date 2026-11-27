import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { PATHS } from '../../routes/paths';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireOnboarding = true
}) => {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center select-none">
        <div className="w-10 h-10 border-4 border-surface-border border-t-crimson rounded-full animate-spin mb-4" />
        <p className="text-sm font-serif text-ivory">Synchronizing candidate session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={PATHS.LOGIN} state={{ from: location }} replace />;
  }

  const isOnboardingCompleted = Boolean(user?.onboardingCompleted);

  // If candidate has not completed onboarding and tries to access protected app routes
  if (requireOnboarding && !isOnboardingCompleted) {
    return <Navigate to={PATHS.ONBOARDING} replace />;
  }

  // If candidate has already completed onboarding and visits onboarding page, redirect to dashboard
  if (!requireOnboarding && location.pathname === PATHS.ONBOARDING && isOnboardingCompleted) {
    return <Navigate to={PATHS.DASHBOARD} replace />;
  }

  return <>{children}</>;
};

