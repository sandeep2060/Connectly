import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ children, requireOnboardingComplete = true }) {
  const { user, isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-[var(--color-bg)] px-4"
        role="status"
        aria-label="Checking authentication"
      >
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 shadow-sm">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#8B5CF6]" />
          <span className="text-sm font-medium text-[var(--color-text-secondary)]">
            Verifying your session...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireOnboardingComplete && !user?.onboardingCompleted) {
    return <Navigate to="/onboarding" replace state={{ from: location }} />;
  }

  return children;
}
