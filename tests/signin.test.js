import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, networkOf } from '../backend/lib/limits.js';
import Attempt from '../backend/models/attempt.js';
import { PASSWORD, sam, visitor } from './server.js';

test('a wrong password and an unknown email get the same answer', async () => {
  await visitor().signUp();
  const wrong = await visitor().signIn(sam.email, 'not the password');
  const unknown = await visitor().signIn('nobody@example.com', 'not the password');
  assert.equal(wrong.status, 401);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
  assert.equal(wrong.set, null);
});

test('an unknown email takes as long as a wrong password', async () => {
  await visitor().signUp();
  const times = { known: [], unknown: [] };
  // Takes turns, so that anything else the computer is doing affects both
  for (let i = 0; i < 5; i += 1) {
    for (const [kind, email] of [['known', sam.email], ['unknown', 'nobody@example.com']]) {
      const start = performance.now();
      assert.equal((await visitor().signIn(email, 'not the password')).status, 401);
      times[kind].push(performance.now() - start);
    }
  }
  const [known, unknown] = [times.known, times.unknown].map((list) => list.sort((x, y) => x - y)[2]);
  // Skipping the hash would make this ratio far smaller
  assert.ok(unknown > known / 3, `${unknown} ms against ${known} ms`);
});

test('database operators in a request are treated as bad input', async () => {
  await visitor().signUp();
  const body = { email: { $gt: '' }, password: { $gt: '' } };
  assert.equal((await visitor().send('POST', '/session', body)).status, 400);
  assert.equal((await visitor().send('POST', '/session', { ...body, password: PASSWORD })).status, 400);
});

test('five wrong passwords block that network, but not the owner elsewhere', async () => {
  await visitor().signUp();
  for (let i = 0; i < LIMITS.account.max; i += 1) assert.equal((await visitor().signIn(sam.email, 'wrong')).status, 401);
  const blocked = await visitor().signIn();
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.equal((await visitor({ ip: '198.51.100.7' }).signIn()).status, 200);
});

test('guesses sent at the same moment still count', async () => {
  await visitor().signUp();
  const results = await Promise.all(Array.from({ length: 20 }, () => visitor().signIn(sam.email, 'wrong')));
  assert.equal(results.filter(({ status }) => status === 401).length, LIMITS.account.max);
  assert.equal(results.filter(({ status }) => status === 429).length, 20 - LIMITS.account.max);
});

test('a limit ends when its time is up, and signing in clears it', async () => {
  await visitor().signUp();
  for (let i = 0; i < LIMITS.account.max; i += 1) await visitor().signIn(sam.email, 'wrong');
  await Attempt.updateMany({}, { expiresAt: new Date(Date.now() - 1) });
  for (let i = 0; i < LIMITS.account.max - 1; i += 1) assert.equal((await visitor().signIn(sam.email, 'wrong')).status, 401);
  assert.equal((await visitor().signIn()).status, 200);
  assert.equal((await visitor().signIn(sam.email, 'wrong')).status, 401);
});

test('IPv6 addresses are grouped by /64', () => {
  assert.equal(networkOf('2001:db8:1:2::5'), networkOf('2001:db8:1:2:ffff::9'));
  assert.notEqual(networkOf('2001:db8:1:2::5'), networkOf('2001:db8:1:3::5'));
  assert.equal(networkOf('2001:db8::1'), '2001:db8:0:0');
  assert.equal(networkOf('::1'), '0:0:0:0');
  assert.equal(networkOf('::ffff:192.0.2.1'), '192.0.2.1');
  assert.equal(networkOf('1:2:3:4:5:6:7:8'), '1:2:3:4');
});
