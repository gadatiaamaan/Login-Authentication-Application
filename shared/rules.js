// The rules for account details. The form uses them for quick feedback, and the
// server checks them again because a request doesn't have to come from the form.

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

const text = (value) => (typeof value === 'string' ? value : '');

export const cleanUsername = (value) => text(value).trim();
export const cleanEmail = (value) => text(value).trim().toLowerCase();

export function usernameProblem(value) {
  if (!/^[a-z0-9_-]{3,30}$/i.test(cleanUsername(value))) {
    return 'Use 3 to 30 letters, numbers, hyphens, or underscores.';
  }
}

export function emailProblem(value) {
  const email = cleanEmail(value);
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) {
    return 'Enter an email address, such as name@example.com.';
  }
}

export function passwordProblem(value, { username, email } = {}) {
  const password = text(value);
  if (password.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  if (new Set(password).size < 5) return 'Use a wider mix of characters.';
  if ([cleanUsername(username).toLowerCase(), cleanEmail(email)].includes(password.toLowerCase())) {
    return "Don't use your username or email as your password.";
  }
}

// Leaves out fields that have no problem
export function problems(checks) {
  return Object.fromEntries(Object.entries(checks).filter(([, problem]) => problem));
}
