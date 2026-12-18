import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

// One of the settings OWASP recommends for scrypt. Each hash uses 32 MB of memory.
const COST = { N: 2 ** 15, r: 8, p: 3 };
const KEY_LENGTH = 32;

// The same characters can be encoded in different ways on different devices
const prepare = (password) => password.normalize('NFKC');

const options = ({ N, r, p }) => ({ N, r, p, maxmem: 256 * N * r });

// The settings are stored with the hash, so they can be raised later
// without breaking existing passwords.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(prepare(password), salt, KEY_LENGTH, options(COST));
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

const decoy = hashPassword(randomBytes(16).toString('hex'));

// With no stored hash, this does the same work and fails. Otherwise a fast reply
// would reveal that an email has no account.
export async function checkPassword(password, stored) {
  const [, N, r, p, salt, key] = (stored ?? await decoy).split('$');
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(
    prepare(password), Buffer.from(salt, 'base64'), expected.length,
    options({ N: Number(N), r: Number(r), p: Number(p) }),
  );
  return timingSafeEqual(actual, expected) && stored !== undefined;
}
