import express from 'express';
import {
  cleanEmail, cleanUsername, emailProblem, passwordProblem, problems, usernameProblem,
} from '../../shared/rules.js';
import { AppError, isDuplicate, requireValid } from '../lib/errors.js';
import { clearAttempts, countAttempt, networkOf } from '../lib/limits.js';
import { checkPassword, hashPassword } from '../lib/password.js';
import { publicUser } from '../lib/publicUser.js';
import { clearCookie, requireSession, startSession } from '../lib/sessions.js';
import Session from '../models/session.js';
import User from '../models/user.js';

const router = express.Router();

// The database enforces unique names and emails, which also settles ties
// between two people who sign up at the same moment.
function explainDuplicate(error) {
  if (!isDuplicate(error)) throw error;
  const fields = error.keyPattern?.email
    ? { email: 'An account already uses this email.' }
    : { username: 'This username is taken.' };
  throw new AppError(409, 'Check the highlighted fields.', { fields });
}

// Asks for the password again before a serious change, with the same limit on guesses
async function confirmPassword(req, field) {
  const password = req.body[field];
  const { user } = req.session;
  requireValid(problems({ [field]: (typeof password !== 'string' || !password) && 'Enter your password.' }));
  await countAttempt('account', `confirm ${user._id}`);
  if (!await checkPassword(password, user.passwordHash)) {
    throw new AppError(403, 'Check the highlighted fields.', { fields: { [field]: "That password isn't right." } });
  }
  await clearAttempts('account', `confirm ${user._id}`);
}

router.post('/', async (req, res) => {
  const { username, email, password } = req.body;
  requireValid(problems({
    username: usernameProblem(username),
    email: emailProblem(email),
    password: passwordProblem(password, { username, email }),
  }));
  await countAttempt('signUp', networkOf(req.ip));
  const user = await User.create({
    username: cleanUsername(username),
    email: cleanEmail(email),
    passwordHash: await hashPassword(password),
  }).catch(explainDuplicate);
  await startSession(req, res, user);
  res.status(201).json({ user: publicUser(user) });
});

router.use(requireSession);

router.patch('/', async (req, res) => {
  const { username } = req.body;
  requireValid(problems({ username: usernameProblem(username) }));
  const user = await User.findByIdAndUpdate(
    req.session.user._id, { username: cleanUsername(username) }, { returnDocument: 'after' },
  ).catch(explainDuplicate);
  if (!user) throw new AppError(401, 'Sign in to continue.');
  res.json({ user: publicUser(user) });
});

router.put('/password', async (req, res) => {
  const { newPassword } = req.body;
  const { user } = req.session;
  requireValid(problems({
    newPassword: passwordProblem(newPassword, user)
      ?? (newPassword === req.body.currentPassword ? 'Choose a different password.' : undefined),
  }));
  await confirmPassword(req, 'currentPassword');

  // Raising the version ends every session in the same step that changes the
  // password, including one being started right now with the old password.
  const updated = await User.findOneAndUpdate(
    { _id: user._id, passwordVersion: user.passwordVersion },
    { $set: { passwordHash: await hashPassword(newPassword) }, $inc: { passwordVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new AppError(409, 'Your password was just changed somewhere else. Sign in again.');
  await startSession(req, res, updated);
  await Session.deleteMany({ user: user._id, passwordVersion: { $lt: updated.passwordVersion } });
  res.json({ user: publicUser(updated) });
});

router.delete('/', async (req, res) => {
  await confirmPassword(req, 'password');
  const { user } = req.session;
  // Sessions stop working as soon as the user is gone
  await User.deleteOne({ _id: user._id });
  await Session.deleteMany({ user: user._id });
  clearCookie(req, res);
  res.status(204).end();
});

export default router;
