/**
 * validation.js
 * Shared validation helpers for passwords, contact numbers, emails, and reservations.
 */

export function evaluatePasswordStrength(password) {
  const rules = {
    len8: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };

  const metCount = Object.values(rules).filter(Boolean).length;
  const percent = password.length === 0 ? 0 : Math.round((metCount / 5) * 100);

  let tier = 'weak';
  let label = 'Enter password';
  if (password.length > 0) {
    if (metCount <= 2) {
      tier = 'weak';
      label = 'Weak';
    } else if (metCount === 3) {
      tier = 'fair';
      label = 'Fair';
    } else if (metCount === 4) {
      tier = 'good';
      label = 'Good';
    } else {
      tier = 'strong';
      label = 'Strong';
    }
  }

  return { rules, metCount, percent, tier, label, isComplete: metCount === 5 };
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function normalizePhoneDigits11(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 11);
}

export function isValidPhone11(digits) {
  return /^\d{11}$/.test(digits);
}
