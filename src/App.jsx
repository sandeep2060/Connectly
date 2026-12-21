import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { LandingPage } from './pages/LandingPage';
import { Toast } from './components/common/Toast';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { useTheme } from './hooks/useTheme';

const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'));
const InboxPage = lazy(() => import('./pages/InboxPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const EditProfilePage = lazy(() => import('./pages/EditProfilePage'));
const ProfilePhotosPage = lazy(() => import('./pages/ProfilePhotosPage'));
const PrivacySettingsPage = lazy(() => import('./pages/PrivacySettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function ScrollToTopOnRoute() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, hash]);

  return null;
}

function RouteFallback() {
  return (
    <div
      className="flex min-h-dvh items-center justify-center bg-[var(--color-bg)] px-4"
      role="status"
      aria-label="Loading page"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 shadow-sm">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#8B5CF6]" />
        <span className="text-sm font-medium text-[var(--color-text-secondary)]">
          Loading Connectly...
        </span>
      </div>
    </div>
  );
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const notify = useCallback(({ tone = 'info', title, description }) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setToast({
      id: Date.now(),
      tone,
      title,
      description,
    });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTopOnRoute />
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route
                  path="/"
                  element={<LandingPage theme={theme} onToggleTheme={toggleTheme} />}
                />
                <Route
                  path="/register"
                  element={
                    <RegisterPage theme={theme} onToggleTheme={toggleTheme} onNotify={notify} />
                  }
                />
                <Route
                  path="/login"
                  element={
                    <LoginPage theme={theme} onToggleTheme={toggleTheme} onNotify={notify} />
                  }
                />
                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute requireOnboardingComplete={false}>
                      <OnboardingPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/discover"
                  element={
                    <ProtectedRoute>
                      <DiscoverPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/inbox"
                  element={
                    <ProtectedRoute>
                      <InboxPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile/edit"
                  element={
                    <ProtectedRoute>
                      <EditProfilePage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile/photos"
                  element={
                    <ProtectedRoute>
                      <ProfilePhotosPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings/privacy"
                  element={
                    <ProtectedRoute>
                      <PrivacySettingsPage
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        onNotify={notify}
                      />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="*"
                  element={<NotFoundPage theme={theme} onToggleTheme={toggleTheme} />}
                />
              </Routes>
            </Suspense>
            <Toast toast={toast} onDismiss={dismissToast} />
          </BrowserRouter>
        </AuthProvider>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;
