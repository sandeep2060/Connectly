import { useEffect } from 'react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { LoginForm } from '../components/auth/LoginForm';

export default function LoginPage({ theme, onToggleTheme, onNotify }) {
  useEffect(() => {
    document.title = 'Sign In — Connectly';
  }, []);

  return (
    <AuthLayout
      theme={theme}
      onToggleTheme={onToggleTheme}
      panelBadge="Welcome Back"
      panelHeadline="Pick Up Where Your Conversations Left Off."
      panelCopy="Sign in to reconnect with people who share your interests and continue building meaningful connections."
    >
      <LoginForm onNotify={onNotify} />
    </AuthLayout>
  );
}
