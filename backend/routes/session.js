import express from 'express';
import { cleanEmail, problems } from '../../shared/rules.js';
import { AppError, requireValid } from '../lib/errors.js';
import { clearAttempts, countAttempt, networkOf } from '../lib/limits.js';
import { checkPassword } from '../lib/password.js';
import { endSession, findSession, requireSession, startSession } from '../lib/sessions.js';
import { publicUser } from '../lib/publicUser.js';
import Session from '../models/session.js';
import User from '../models/user.js';

const router = express.Router();

// Who is signed in. Being signed out is a normal answer, not an error.
router.get('/session', async (req, res) => {
  const session = await findSession(req);
  res.json({ user: session && publicUser(session.user) });
});

router.post('/session', async (req, res) => {
  const { password } = req.body;
  const email = cleanEmail(req.body.email);
  requireValid(problems({
    email: !email && 'Enter your email.',
    password: (typeof password !== 'string' || !password) && 'Enter your password.',
  }));

  const network = networkOf(req.ip);
  await countAttempt('network', network);
  await countAttempt('account', `${network} ${email}`);

  const user = await User.findOne({ email });
  if (!await checkPassword(password, user?.passwordHash)) {
    throw new AppError(401, "That email and password don't match an account.");
  }
  await clearAttempts('account', `${network} ${email}`);
  await startSession(req, res, user);
  res.json({ user: publicUser(user) });
});

router.delete('/session', async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

router.get('/sessions', requireSession, async (req, res) => {
  const { user, _id } = req.session;
  const sessions = await Session.find({
    user: user._id, passwordVersion: user.passwordVersion, expiresAt: { $gt: new Date() },
  }).sort({ lastSeenAt: -1 }).lean();
  res.json({
    sessions: sessions.map((session) => ({
      id: session._id,
      device: session.device,
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt,
      current: session._id.equals(_id),
    })),
  });
});

// Signs out everywhere except here
router.delete('/sessions', requireSession, async (req, res) => {
  await Session.deleteMany({ user: req.session.user._id, _id: { $ne: req.session._id } });
  res.status(204).end();
});

// The user is part of the search, so nobody can end another person's session
router.delete('/sessions/:id', requireSession, async (req, res) => {
  const { id } = req.params;
  const { deletedCount } = /^[0-9a-f]{24}$/.test(id)
    ? await Session.deleteOne({ _id: id, user: req.session.user._id })
    : { deletedCount: 0 };
  if (!deletedCount) throw new AppError(404, 'That session has already ended.');
  res.status(204).end();
});

export default router;
