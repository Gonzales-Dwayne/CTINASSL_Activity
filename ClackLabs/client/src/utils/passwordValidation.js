export const PASSWORD_REQUIREMENTS = 'At least 8 characters, with an uppercase letter, a lowercase letter, a number, and a special character.';

export function getPasswordValidationError(password) {
  const value = String(password || '');
  if (
    value.length < 8
    || new TextEncoder().encode(value).length > 72
    || !/[A-Z]/.test(value)
    || !/[a-z]/.test(value)
    || !/[0-9]/.test(value)
    || !/[^A-Za-z0-9\s]/.test(value)
  ) {
    return 'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character (maximum 72 UTF-8 bytes).';
  }
  return '';
}
