// Uses the finished app in Chrome, with the real pages, cookies, and security headers.
// Run it with `npm run test:browser`, which builds the pages first.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { chromium } from 'playwright-core';
import { createApp, serveBuild } from '../backend/app.js';

const PASSWORD = 'correct horse battery';
let database;
let server;
let chrome;
let home;

before(async () => {
  [database, chrome] = await Promise.all([MongoMemoryServer.create(), chromium.launch({ channel: 'chrome' })]);
  await mongoose.connect(database.getUri('test'));
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = createApp({ servePages: serveBuild }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  home = `http://localhost:${server.address().port}`;
});

after(async () => {
  await chrome?.close();
  server?.close();
  server?.closeAllConnections();
  await mongoose.disconnect();
  await database?.stop();
});

beforeEach(() => Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany())));

// Each person gets a separate browser profile. Any script error fails the test.
async function open(t, path = '/') {
  const context = await chrome.newContext();
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(home + path);
  return page;
}

const heading = (page, name) => page.getByRole('heading', { level: 1, name }).waitFor();
const field = (page, name) => page.getByRole('textbox', { name, exact: true });

async function signUp(page, username = 'sam') {
  await page.goto(`${home}/signup`);
  await field(page, 'Username').fill(username);
  await field(page, 'Email').fill(`${username}@example.com`);
  await field(page, 'Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await heading(page, username);
}

async function signIn(page, password = PASSWORD) {
  await field(page, 'Email').fill('sam@example.com');
  await field(page, 'Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('sign up, reload, sign out, and sign in again', async (t) => {
  const page = await open(t);
  await signUp(page);
  await page.reload();
  await heading(page, 'sam');
  assert.equal(await page.evaluate(() => document.cookie), '');
  await page.getByRole('button', { name: 'Sign out' }).first().click();
  await heading(page, 'Your account, under your control');
  await page.getByRole('link', { name: 'Sign in' }).first().click();
  await signIn(page, 'not the password');
  await page.getByText("That email and password don't match an account.").waitFor();
  await signIn(page);
  await heading(page, 'sam');
});

test('the form explains problems and moves to the first one', async (t) => {
  const page = await open(t, '/signup');
  await field(page, 'Username').fill('sam');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Enter an email address').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.name), 'email');
  await page.getByRole('button', { name: 'Show password' }).click();
  assert.equal(await page.locator('[name=password]').getAttribute('type'), 'text');
});

test('a private page asks you to sign in, then returns to it', async (t) => {
  await signUp(await open(t));
  const page = await open(t, '/profile');
  await heading(page, 'Sign in');
  await signIn(page);
  await heading(page, 'sam');
  assert.equal(new URL(page.url()).pathname, '/profile');
});

test('signing out another device ends its session', async (t) => {
  const laptop = await open(t);
  await signUp(laptop);
  const phone = await open(t, '/signin');
  await signIn(phone);
  await heading(phone, 'sam');
  await laptop.reload();
  await laptop.getByRole('button', { name: /^Sign out Chrome/ }).click();
  await laptop.getByText('That device is signed out.').waitFor();
  // The phone finds out the next time it does something
  await phone.getByRole('button', { name: 'Save username' }).click();
  await heading(phone, 'Sign in');
});

test('change the username and password, then delete the account', async (t) => {
  const page = await open(t);
  await signUp(page);
  await field(page, 'Username').fill('sammy');
  await page.getByRole('button', { name: 'Save username' }).click();
  await heading(page, 'sammy');
  await field(page, 'Current password').fill(PASSWORD);
  await field(page, 'New password').fill('a brand new password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByText('Your password is changed').waitFor();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await field(page, 'Password').fill('a brand new password');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await heading(page, 'Your account, under your control');
});
