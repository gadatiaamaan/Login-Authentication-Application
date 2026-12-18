import { createHash } from 'node:crypto';
import { isIPv6 } from 'node:net';
import Attempt from '../models/attempt.js';
import { AppError, isDuplicate } from './errors.js';

const MINUTE = 60_000;

export const LIMITS = {
  // Wrong passwords for one account from one network
  account: { max: 5, window: 15 * MINUTE },
  // All sign-ins from one network, whichever accounts they are for
  network: { max: 50, window: 15 * MINUTE },
  signUp: { max: 20, window: 60 * MINUTE },
};

// One IPv6 customer usually controls a whole /64 block, so the block counts as one
export function networkOf(ip = '') {
  const address = ip.replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '');
  if (!isIPv6(address)) return address;
  const [start, end] = new URL(`http://[${address}]`).hostname.slice(1, -1).split('::');
  const first = start ? start.split(':') : [];
  const last = end ? end.split(':') : [];
  const zeros = end === undefined ? 0 : 8 - first.length - last.length;
  return [...first, ...Array(zeros).fill('0'), ...last].slice(0, 4).join(':');
}

const idFor = (name, key) => `${name}:${createHash('sha256').update(key).digest('hex')}`;

// Counts an attempt before it is tried, in one database step, so many requests
// sent at the same moment can't get past the limit.
export async function countAttempt(name, key) {
  const { max, window } = LIMITS[name];
  const now = new Date();
  const active = { $gt: ['$expiresAt', now] };
  const add = () => Attempt.findOneAndUpdate(
    { _id: idFor(name, key) },
    [{
      $set: {
        count: { $cond: [active, { $add: ['$count', 1] }, 1] },
        expiresAt: { $cond: [active, '$expiresAt', new Date(now.getTime() + window)] },
      },
    }],
    { upsert: true, returnDocument: 'after', updatePipeline: true },
  ).lean();

  // Two first attempts can both try to create the record. The second then updates it.
  const { count, expiresAt } = await add().catch((error) => {
    if (isDuplicate(error)) return add();
    throw error;
  });
  if (count > max) {
    const seconds = Math.max(1, Math.ceil((expiresAt - now) / 1000));
    const minutes = Math.ceil(seconds / 60);
    throw new AppError(429, `Too many tries. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`, {
      retryAfter: seconds,
    });
  }
}

export const clearAttempts = (name, key) => Attempt.deleteOne({ _id: idFor(name, key) });
