const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (for example, alex@example.com).';
  }
  return '';
}

export function getPasswordRequirements(password) {
  const value = String(password || '');
  return [
    {
      id: 'length',
      label: 'Minimum 8 characters',
      met: value.length >= 8,
    },
    {
      id: 'uppercase',
      label: 'At least one uppercase letter',
      met: /[A-Z]/.test(value),
    },
    {
      id: 'number',
      label: 'At least one number',
      met: /\d/.test(value),
    },
    {
      id: 'special',
      label: 'At least one special character',
      met: /[^A-Za-z0-9]/.test(value),
    },
  ];
}

export function getPasswordStrength(password) {
  const value = String(password || '');
  if (!value) {
    return { score: 0, label: 'Enter a password', tone: 'neutral' };
  }

  const reqs = getPasswordRequirements(value);
  const metCount = reqs.filter((item) => item.met).length;
  const hasLower = /[a-z]/.test(value);
  const isLong = value.length >= 12;

  if (metCount <= 1) {
    return { score: 1, label: 'Weak', tone: 'danger' };
  }
  if (metCount === 2) {
    return { score: 2, label: 'Fair', tone: 'warning' };
  }
  if (metCount === 3 || !hasLower) {
    return { score: 3, label: 'Good', tone: 'primary' };
  }
  if (metCount === 4 && isLong) {
    return { score: 4, label: 'Strong', tone: 'success' };
  }
  return { score: 4, label: 'Strong', tone: 'success' };
}

export function getAdultCutoffDateString() {
  const today = new Date();
  const year = today.getFullYear() - 18;
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateAdultDob(dobString) {
  if (!dobString) {
    return 'Please select your date of birth.';
  }

  const parts = String(dobString).split('-');
  if (parts.length !== 3) {
    return 'Please enter a valid date of birth.';
  }

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return 'Please enter a valid date of birth.';
  }

  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return 'Please enter a valid calendar date.';
  }

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  if (birthDate > todayMidnight) {
    return 'Date of birth cannot be in the future.';
  }

  if (year < 1900) {
    return 'Please enter a realistic birth year.';
  }

  let age = todayMidnight.getFullYear() - birthDate.getFullYear();
  const monthDiff = todayMidnight.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && todayMidnight.getDate() < birthDate.getDate())) {
    age -= 1;
  }

  if (age < 18) {
    return 'Connectly is exclusively for adults aged 18 and above.';
  }

  return '';
}

export function validateFullName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    return 'Please enter your full name.';
  }
  if (trimmed.length < 2) {
    return 'Full name must be at least 2 characters.';
  }
  if (trimmed.length > 80) {
    return 'Full name must be 80 characters or fewer.';
  }
  return '';
}
