import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Calendar, CheckCircle2, Mail, ShieldAlert, User } from 'lucide-react';
import { Input } from '../common/Input';
import { PasswordInput } from '../common/PasswordInput';
import { Button } from '../common/Button';
import { PasswordStrength } from './PasswordStrength';
import { useAuth } from '../../context/AuthContext';
import {
  getAdultCutoffDateString,
  getPasswordRequirements,
  validateAdultDob,
  validateEmail,
  validateFullName,
} from '../../utils/validation';

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  dob: '',
  acceptTerms: false,
};

export function RegisterForm({ onNotify }) {
  const { register } = useAuth();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [registeredUser, setRegisteredUser] = useState(null);

  const adultCutoff = getAdultCutoffDateString();

  const validateField = (name, val, allValues = values) => {
    switch (name) {
      case 'fullName':
        return validateFullName(val);
      case 'email':
        return validateEmail(val);
      case 'password': {
        if (!val) return 'Please create a password.';
        const unmet = getPasswordRequirements(val).filter((req) => !req.met);
        if (unmet.length > 0) {
          return `Password still needs: ${unmet.map((u) => u.label.toLowerCase()).join(', ')}.`;
        }
        return '';
      }
      case 'confirmPassword':
        if (!val) return 'Please confirm your password.';
        if (val !== allValues.password) return 'Passwords do not match.';
        return '';
      case 'dob':
        return validateAdultDob(val);
      case 'acceptTerms':
        return val ? '' : 'Please accept the Terms and Privacy Policy to continue.';
      default:
        return '';
    }
  };

  const handleChange = (field) => (event) => {
    const nextValue = field === 'acceptTerms' ? event.target.checked : event.target.value;
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    if (formError) setFormError('');

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateField(field, nextValue, nextValues),
      }));
    }

    if (field === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateField('confirmPassword', nextValues.confirmPassword, nextValues),
      }));
    }
  };

  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, values[field], values),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setFormError('');

    const allFields = ['fullName', 'email', 'password', 'confirmPassword', 'dob', 'acceptTerms'];
    const nextTouched = {};
    const nextErrors = {};

    for (const field of allFields) {
      nextTouched[field] = true;
      const err = validateField(field, values[field], values);
      if (err) nextErrors[field] = err;
    }

    setTouched(nextTouched);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      onNotify?.({
        tone: 'error',
        title: 'Please check the highlighted fields',
        description: 'Some required details need your attention before continuing.',
      });
      return;
    }

    setSubmitting(true);

    try {
      const response = await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        dateOfBirth: values.dob,
      });

      setRegisteredUser(response.user);
      onNotify?.({
        tone: 'success',
        title: 'Account created',
        description: 'Your Connectly account is ready. Please sign in to continue.',
      });
    } catch (error) {
      if (error?.fieldErrors) {
        const mappedErrors = { ...error.fieldErrors };
        if (mappedErrors.dateOfBirth) {
          mappedErrors.dob = mappedErrors.dateOfBirth;
          delete mappedErrors.dateOfBirth;
        }
        setErrors((prev) => ({ ...prev, ...mappedErrors }));
        setTouched((prev) => ({
          ...prev,
          ...Object.keys(mappedErrors).reduce((acc, key) => ({ ...acc, [key]: true }), {}),
        }));
      }

      const message = error?.message || 'Unable to create your account right now.';
      setFormError(message);
      onNotify?.({
        tone: 'error',
        title: 'Registration failed',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredUser) {
    return (
      <div className="rounded-3xl connectly-card p-6 sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#22C55E]/12 text-[#22C55E]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          Welcome to Connectly, {registeredUser.fullName}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          Your account for{' '}
          <span className="font-semibold text-[var(--color-text-primary)]">
            {registeredUser.email}
          </span>{' '}
          has been created. Sign in with your email and password to access your dashboard.
        </p>

        <div className="mt-5 rounded-2xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/8 p-4 text-xs leading-relaxed text-[var(--color-text-secondary)]">
          <strong className="font-semibold text-[var(--color-text-primary)]">
            Email verification status:
          </strong>{' '}
          {registeredUser.emailVerified ? 'Verified' : 'Pending (verification emails will be added in a future milestone)'}.
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button variant="primary" size="md" to="/login" fullWidth>
            Continue to Sign In
          </Button>
          <Button variant="secondary" size="md" to="/" fullWidth>
            Back to Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl connectly-card p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-[1.75rem]">
          Create your account
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
          Join Connectly to discover new friends and meaningful conversations.
        </p>
      </div>

      {/* Mandatory visible 18+ eligibility notice */}
      <div
        className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#8B5CF6]/25 bg-[#8B5CF6]/8 px-3.5 py-3 text-xs leading-relaxed text-[var(--color-text-primary)]"
        role="note"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8B5CF6]" aria-hidden="true" />
        <span>
          <strong>Connectly is exclusively for adults aged 18 and above.</strong> Your date of birth is verified on the server during sign-up.
        </span>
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
          label="Full name"
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Alex Rivera"
          icon={User}
          required
          value={values.fullName}
          onChange={handleChange('fullName')}
          onBlur={handleBlur('fullName')}
          error={touched.fullName ? errors.fullName : ''}
        />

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

        <div className="space-y-2.5">
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a strong password"
            required
            value={values.password}
            onChange={handleChange('password')}
            onBlur={handleBlur('password')}
            error={touched.password ? errors.password : ''}
          />
          <PasswordStrength password={values.password} />
        </div>

        <PasswordInput
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          required
          value={values.confirmPassword}
          onChange={handleChange('confirmPassword')}
          onBlur={handleBlur('confirmPassword')}
          error={touched.confirmPassword ? errors.confirmPassword : ''}
        />

        <Input
          label="Date of birth"
          name="dob"
          type="date"
          max={adultCutoff}
          min="1900-01-01"
          icon={Calendar}
          required
          hint="Must be 18 years or older to register."
          value={values.dob}
          onChange={handleChange('dob')}
          onBlur={handleBlur('dob')}
          error={touched.dob ? errors.dob : ''}
        />

        <div className="pt-1">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              name="acceptTerms"
              checked={values.acceptTerms}
              onChange={handleChange('acceptTerms')}
              onBlur={handleBlur('acceptTerms')}
              aria-invalid={touched.acceptTerms && errors.acceptTerms ? 'true' : 'false'}
              className="mt-0.5 h-4 w-4 rounded border-[var(--color-border-strong)] accent-[#8B5CF6] cursor-pointer"
            />
            <span className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
              I confirm I am at least 18 years old and agree to Connectly&apos;s Terms of Service and Privacy Policy.
            </span>
          </label>
          {touched.acceptTerms && errors.acceptTerms && (
            <p role="alert" className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#EF4444]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.acceptTerms}</span>
            </p>
          )}
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            {submitting ? 'Creating account...' : 'Create Account'}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--color-text-secondary)]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#8B5CF6] transition-colors hover:text-[#7C3AED]"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
