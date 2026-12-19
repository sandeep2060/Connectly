import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Info, Mail } from 'lucide-react';
import { Input } from '../common/Input';
import { PasswordInput } from '../common/PasswordInput';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { validateEmail } from '../../utils/validation';

export function LoginForm({ onNotify }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const validateField = (name, value) => {
    if (name === 'email') {
      return validateEmail(value);
    }
    if (name === 'password') {
      if (!String(value || '')) {
        return 'Please enter your password.';
      }
      return '';
    }
    return '';
  };

  const handleChange = (field) => (event) => {
    const nextValue = field === 'rememberMe' ? event.target.checked : event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (formError) setFormError('');

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateField(field, nextValue),
      }));
    }
  };

  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, values[field]),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setFormError('');

    const nextTouched = { email: true, password: true };
    const nextErrors = {};

    const emailErr = validateField('email', values.email);
    const passwordErr = validateField('password', values.password);
    if (emailErr) nextErrors.email = emailErr;
    if (passwordErr) nextErrors.password = passwordErr;

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      onNotify?.({
        tone: 'error',
        title: 'Check your sign-in details',
        description: 'Please enter a valid email address and password.',
      });
      return;
    }

    setSubmitting(true);

    try {
      const result = await login({
        email: values.email.trim(),
        password: values.password,
      });

      onNotify?.({
        tone: 'success',
        title: `Welcome back, ${result.user.fullName}`,
        description: result.user.onboardingCompleted
          ? 'Signed in securely.'
          : 'Let’s finish setting up your Connectly profile.',
      });

      const defaultTarget = result.user.onboardingCompleted ? '/dashboard' : '/onboarding';
      const redirectTarget =
        result.user.onboardingCompleted && location.state?.from?.pathname
          ? location.state.from.pathname
          : defaultTarget;
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      if (error?.fieldErrors) {
        setErrors((prev) => ({ ...prev, ...error.fieldErrors }));
      }
      const message = error?.message || 'Unable to sign in. Please try again.';
      setFormError(message);
      onNotify?.({
        tone: 'error',
        title: 'Sign in unsuccessful',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl connectly-card p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-[1.75rem]">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
          Sign in to continue your conversations on Connectly.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-3.5 py-3 text-xs font-medium leading-relaxed text-[#EF4444]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <Input
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="alex@example.com"
          icon={Mail}
          required
          value={values.email}
          onChange={handleChange('email')}
          onBlur={handleBlur('email')}
          error={touched.email ? errors.email : ''}
        />

        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          value={values.password}
          onChange={handleChange('password')}
          onBlur={handleBlur('password')}
          error={touched.password ? errors.password : ''}
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--color-text-secondary)]">
            <input
              type="checkbox"
              name="rememberMe"
              checked={values.rememberMe}
              onChange={handleChange('rememberMe')}
              className="h-4 w-4 rounded border-[var(--color-border-strong)] accent-[#8B5CF6] cursor-pointer"
            />
            <span>Keep session active</span>
          </label>

          <button
            type="button"
            onClick={() => setForgotOpen((prev) => !prev)}
            className="text-xs font-semibold text-[#8B5CF6] transition-colors hover:text-[#7C3AED] cursor-pointer"
          >
            Forgot password?
          </button>
        </div>

        {forgotOpen && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs leading-relaxed text-[var(--color-text-secondary)]"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" aria-hidden="true" />
            <span>
              Password reset emails are not active yet in this milestone. Email delivery will be added in an upcoming update.
            </span>
          </div>
        )}

        <div className="pt-2">
          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-text-secondary)]">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-semibold text-[#8B5CF6] transition-colors hover:text-[#7C3AED]"
        >
          Create one.
        </Link>
      </p>
    </div>
  );
}
