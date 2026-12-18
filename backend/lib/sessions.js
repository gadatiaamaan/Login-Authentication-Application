import { createHash, randomBytes } from 'node:crypto';
import Session from '../models/session.js';
import { AppError } from './errors.js';

const DAY = 24 * 60 * 60_000;
export const SESSION_LENGTH = 7 * DAY;
const SEEN_INTERVAL = 60_000;

const hash = (token) => createHash('sha256').update(token).digest('hex');

// The browser only accepts a "__Host-" cookie if it is Secure and belongs to this
// exact host, so another site on the same domain can't set it.
const cookieName = (secure) => (secure ? '__Host-session' : 'session');
const cookieOptions = (secure) => ({ httpOnly: true, secure, sameSite: 'strict', path: '/' });

function readToken(req) {
  const prefix = `${cookieName(req.app.locals.secureCookies)}=`;
  return req.headers.cookie?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
}

function describeDevice(agent = '') {
  const find = (names) => names.find(([, pattern]) => pattern.test(agent))?.[0];
  const browser = find([
    ['Edge', /Edg/], ['Opera', /OPR\//], ['Firefox', /Firefox|FxiOS/],
    ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/],
  ]);
  const system = find([
    ['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/],
    ['Windows', /Windows/], ['Mac', /Macintosh/], ['Linux', /Linux/],
  ]);
  return [browser ?? 'Unknown browser', system].filter(Boolean).join(' on ');
}

// Only a hash of the token is stored, so a copy of the database can't be used to sign in
export async function startSession(req, res, user) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_LENGTH);
  const old = readToken(req);
  await Session.create({
    tokenHash: hash(token),
    user: user._id,
    passwordVersion: user.passwordVersion,
    device: describeDevice(req.headers['user-agent']),
    createdAt: now,
    lastSeenAt: now,
    expiresAt,
  });
  if (old) await Session.deleteOne({ tokenHash: hash(old) });
  const { secureCookies } = req.app.locals;
  res.cookie(cookieName(secureCookies), token, { ...cookieOptions(secureCookies), expires: expiresAt });
}

export function clearCookie(req, res) {
  const { secureCookies } = req.app.locals;
  res.clearCookie(cookieName(secureCookies), cookieOptions(secureCookies));
}

export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await Session.deleteOne({ tokenHash: hash(token) });
  clearCookie(req, res);
}

export async function findSession(req) {
  const token = readToken(req);
  if (!token) return null;
  const now = new Date();
  // MongoDB can take a minute to delete an expired session, so the time is checked here too
  const session = await Session.findOne({ tokenHash: hash(token), expiresAt: { $gt: now } }).populate('user');
  if (!session?.user || session.user.passwordVersion !== session.passwordVersion) return null;
  if (now - session.lastSeenAt > SEEN_INTERVAL) {
    await Session.updateOne({ _id: session._id }, { lastSeenAt: now });
  }
  return session;
}

export async function requireSession(req, res, next) {
  req.session = await findSession(req);
  if (!req.session) {
    clearCookie(req, res);
    throw new AppError(401, 'Sign in to continue.');
  }
  next();
}
