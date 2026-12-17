import { useEffect } from 'react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { RegisterForm } from '../components/auth/RegisterForm';

export default function RegisterPage({ theme, onToggleTheme, onNotify }) {
  useEffect(() => {
    document.title = 'Create Account — Connectly';
  }, []);

  return (
    <AuthLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      panelBadge="18+ Adults-Only Community"
      panelHeadline="Start Something Worth Talking About."
      panelCopy="Create your profile to meet nearby people, spark friendships, and explore genuine connections at your own pace."
    >
      <RegisterForm onNotify={onNotify} />
    </AuthLayout>
  );
}
