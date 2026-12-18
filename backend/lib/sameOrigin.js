import { AppError } from './errors.js';

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS'];

// Stops other websites from sending changes with a visitor's cookie. Browsers add
// these headers themselves and pages can't alter them. A request with neither
// doesn't come from a current browser, so there is no visitor to protect.
export function sameOrigin(req, res, next) {
  if (READ_ONLY.includes(req.method)) return next();
  const site = req.headers['sec-fetch-site'];
  const { origin, host } = req.headers;
  const allowed = site
    ? site === 'same-origin' || site === 'none'
    : !origin || (URL.canParse(origin) && new URL(origin).host === host);
  if (!allowed) throw new AppError(403, 'This request came from another site.');
  next();
}
