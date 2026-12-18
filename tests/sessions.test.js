import assert from 'node:assert/strict';
import { test } from 'node:test';
import Session from '../backend/models/session.js';
import User from '../backend/models/user.js';
import { address, sam, visitor } from './server.js';

test('signing out ends the session itself, so a copied cookie stops working', async () => {
  const me = visitor();
  await me.signUp();
  const copy = visitor();
  copy.cookie = me.cookie;
  assert.ok(await copy.user());
  await me.send('DELETE', '/session');
  assert.equal(me.cookie, undefined);
  assert.equal(await copy.user(), null);
});

test('signing in replaces the earlier session in the same browser', async () => {
  const me = visitor();
  await me.signUp();
  const first = me.cookie;
  await me.signIn();
  assert.notEqual(me.cookie, first);
  assert.equal(await Session.countDocuments(), 1);
});

test('an expired session is refused, even before the database deletes it', async () => {
  const me = visitor();
  await me.signUp();
  await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1) });
  // Uses a protected page first, because checking who is signed in keeps the cookie
  assert.equal((await me.send('GET', '/sessions')).status, 401);
  assert.equal(me.cookie, undefined);
});

test('sessions are listed and can be ended, one or all', async () => {
  const me = visitor({ 'User-Agent': 'Mozilla/5.0 (Macintosh) Chrome/140 Safari/537' });
  const phone = visitor({ 'User-Agent': 'Mozilla/5.0 (iPhone) Safari/604' });
  const tablet = visitor();
  await me.signUp();
  await phone.signIn();
  await tablet.signIn();
  const { sessions } = (await me.send('GET', '/sessions')).body;
  assert.equal(sessions.length, 3);
  assert.equal(sessions.find(({ current }) => current).device, 'Chrome on Mac');
  const other = sessions.find(({ device }) => device === 'Safari on iPhone');
  assert.equal((await me.send('DELETE', `/sessions/${other.id}`)).status, 204);
  assert.equal(await phone.user(), null);
  assert.ok(await tablet.user());
  assert.equal((await me.send('DELETE', '/sessions')).status, 204);
  assert.equal(await tablet.user(), null);
  assert.ok(await me.user());
});

test("nobody can end another person's session", async () => {
  const me = visitor();
  const other = visitor();
  await me.signUp();
  await other.signUp({ ...sam, username: 'alex', email: 'alex@example.com' });
  const { sessions } = (await me.send('GET', '/sessions')).body;
  assert.equal((await other.send('DELETE', `/sessions/${sessions[0].id}`)).status, 404);
  assert.equal((await other.send('DELETE', '/sessions/nonsense')).status, 404);
  assert.ok(await me.user());
});

test('private routes need a session', async () => {
  for (const [method, path] of [
    ['GET', '/sessions'], ['DELETE', '/sessions'], ['DELETE', `/sessions/${'a'.repeat(24)}`],
    ['PATCH', '/account'], ['PUT', '/account/password'], ['DELETE', '/account'],
  ]) {
    const made_up = visitor();
    made_up.cookie = '__Host-session=made-up';
    assert.equal((await visitor().send(method, path)).status, 401, `${method} ${path}`);
    assert.equal((await made_up.send(method, path)).status, 401, `${method} ${path}`);
  }
});

test('a session started with the old password during a change does not survive', async () => {
  const me = visitor();
  const late = visitor();
  await me.signUp();
  await late.signIn();
  // The change has reached the account, but the old sessions are still stored
  await User.updateOne({ email: sam.email }, { $inc: { passwordVersion: 1 } });
  assert.equal(await Session.countDocuments(), 2);
  assert.equal(await late.user(), null);
});

test('other websites cannot make changes', async () => {
  const me = visitor();
  await me.signUp();
  const host = address();
  const signOut = (headers) => me.send('DELETE', '/sessions', undefined, headers);
  assert.equal((await signOut({ 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await signOut({ 'Sec-Fetch-Site': 'same-site' })).status, 403);
  assert.equal((await signOut({ Origin: 'https://evil.example' })).status, 403);
  assert.equal((await signOut({ Origin: 'null' })).status, 403);
  assert.equal((await signOut({ 'Sec-Fetch-Site': 'same-origin' })).status, 204);
  assert.equal((await signOut({ Origin: `http://${host}` })).status, 204);
});

test('bad requests get a clear answer and no internal details', async () => {
  const broken = await visitor().send('POST', '/session', '{"email":');
  assert.deepEqual([broken.status, broken.body], [400, { error: "The request couldn't be read." }]);
  assert.equal((await visitor().send('POST', '/session', { email: 'x'.repeat(20_000) })).status, 413);
  assert.equal((await visitor().send('GET', '/nothing')).status, 404);
  const { headers } = await visitor().send('GET', '/session');
  assert.equal(headers.get('cache-control'), 'no-store');
  assert.equal(headers.get('x-powered-by'), null);
  assert.match(headers.get('content-security-policy'), /default-src 'self'/);
});
