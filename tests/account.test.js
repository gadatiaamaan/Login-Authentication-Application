import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../backend/lib/limits.js';
import Session from '../backend/models/session.js';
import User from '../backend/models/user.js';
import { PASSWORD, sam, visitor } from './server.js';

test('signing up signs you in, and only shows public details', async () => {
  const me = visitor();
  const { status, body } = await me.signUp({ ...sam, email: '  Sam@Example.com ' });
  assert.equal(status, 201);
  assert.deepEqual(Object.keys(body.user).sort(), ['createdAt', 'email', 'username']);
  assert.equal(body.user.email, 'sam@example.com');
  assert.equal((await me.user()).username, 'Sam');
});

test('the cookie is hidden from scripts and limited to this site over HTTPS', async () => {
  const { set } = await visitor().signUp();
  for (const part of [/^__Host-session=/, /HttpOnly/, /Secure/, /SameSite=Strict/, /Path=\//]) assert.match(set, part);
  assert.doesNotMatch(set, /Domain/);
});

test('the database holds neither the password nor the session token', async () => {
  const me = visitor();
  await me.signUp();
  const stored = JSON.stringify([await User.find().lean(), await Session.find().lean()]);
  assert.ok(!stored.includes(PASSWORD));
  assert.ok(!stored.includes(me.cookie.split('=')[1]));
  assert.match((await User.findOne()).passwordHash, /^scrypt\$/);
});

test('invalid details are refused, with a reason for each field', async () => {
  const { status, body } = await visitor().signUp({ username: 'a b', email: 'nope', password: 'short' });
  assert.equal(status, 400);
  assert.deepEqual(Object.keys(body.fields), ['username', 'email', 'password']);
  for (const password of ['x'.repeat(129), 'aaaaaaaaaaaaaaaa', 'sam@example.com', 'SAM@example.com', undefined, 123456789012]) {
    assert.ok((await visitor().signUp({ ...sam, password })).body.fields.password, String(password));
  }
  assert.equal(await User.countDocuments(), 0);
});

test('usernames and emails are unique, whatever their capitals', async () => {
  await visitor().signUp();
  const email = await visitor().signUp({ ...sam, username: 'other', email: 'SAM@example.com' });
  const username = await visitor().signUp({ ...sam, username: 'sAM', email: 'other@example.com' });
  assert.equal(email.status, 409);
  assert.ok(email.body.fields.email);
  assert.equal(username.status, 409);
  assert.ok(username.body.fields.username);
});

test('when many people claim one username at once, one gets it', async () => {
  const results = await Promise.all(Array.from({ length: 10 }, (_, i) => (
    visitor().signUp({ ...sam, email: `sam${i}@example.com` })
  )));
  assert.equal(results.filter(({ status }) => status === 201).length, 1);
  assert.equal(results.filter(({ status }) => status === 409).length, 9);
});

test('the username can be changed, unless it is taken', async () => {
  const me = visitor();
  await me.signUp();
  await visitor().signUp({ ...sam, username: 'alex', email: 'alex@example.com' });
  assert.equal((await me.send('PATCH', '/account', { username: 'sammy' })).body.user.username, 'sammy');
  assert.equal((await me.send('PATCH', '/account', { username: 'ALEX' })).status, 409);
  assert.equal((await me.send('PATCH', '/account', { username: '' })).status, 400);
  // Only the username can be changed this way
  await me.send('PATCH', '/account', { username: 'sammy', email: 'new@example.com', passwordVersion: 9 });
  assert.equal((await me.user()).email, sam.email);
});

test('changing the password signs out other devices and keeps this one', async () => {
  const me = visitor();
  const other = visitor();
  await me.signUp();
  await other.signIn();
  const oldCookie = me.cookie;
  const newPassword = 'a brand new password';
  const change = (currentPassword, next) => me.send('PUT', '/account/password', { currentPassword, newPassword: next });
  assert.equal((await change('wrong', newPassword)).status, 403);
  assert.ok((await change(PASSWORD, PASSWORD)).body.fields.newPassword);
  assert.ok(await other.user());
  assert.equal((await change(PASSWORD, newPassword)).status, 200);
  assert.ok(await me.user());
  assert.notEqual(me.cookie, oldCookie);
  assert.equal(await other.user(), null);
  assert.equal((await visitor().signIn()).status, 401);
  assert.equal((await visitor().signIn(sam.email, newPassword)).status, 200);
});

test('a signed-in visitor gets five guesses at the password', async () => {
  const me = visitor();
  await me.signUp();
  for (let i = 0; i < LIMITS.account.max; i += 1) {
    assert.equal((await me.send('DELETE', '/account', { password: 'wrong' })).status, 403);
  }
  assert.equal((await me.send('DELETE', '/account', { password: PASSWORD })).status, 429);
  assert.ok(await me.user());
});

test('deleting the account needs the password and ends every session', async () => {
  const me = visitor();
  const other = visitor();
  await me.signUp();
  await other.signIn();
  assert.equal((await me.send('DELETE', '/account', {})).status, 400);
  assert.equal((await me.send('DELETE', '/account', { password: PASSWORD })).status, 204);
  assert.equal(await other.user(), null);
  assert.equal((await visitor().signIn()).status, 401);
  assert.deepEqual([await User.countDocuments(), await Session.countDocuments()], [0, 0]);
});
