// Starts the server and an empty database for one test file. Each file has its own,
// so the files can run at the same time.
import { after, before, beforeEach } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../backend/app.js';
import Attempt from '../backend/models/attempt.js';
import Session from '../backend/models/session.js';
import User from '../backend/models/user.js';

export const PASSWORD = 'correct horse battery';
export const sam = { username: 'Sam', email: 'sam@example.com', password: PASSWORD };
let database;
let server;

before(async () => {
  database = await MongoMemoryServer.create();
  await mongoose.connect(database.getUri('test'));
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  // One trusted proxy lets a test choose its address with X-Forwarded-For
  server = createApp({ trustProxy: 1 }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
});

after(async () => {
  server?.close();
  server?.closeAllConnections();
  await mongoose.disconnect();
  await database?.stop();
});

beforeEach(() => Promise.all([User, Session, Attempt].map((model) => model.deleteMany())));

export const address = () => `localhost:${server.address().port}`;

// A browser, as far as the server can tell: it keeps the cookie it is given
export function visitor({ ip = '203.0.113.1', ...headers } = {}) {
  const me = {
    cookie: undefined,
    async send(method, path, body, extra = {}) {
      const response = await fetch(`http://${address()}/api${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': ip,
          ...(me.cookie && { Cookie: me.cookie }),
          ...headers,
          ...extra,
        },
        body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
      });
      const set = response.headers.get('set-cookie');
      if (set) me.cookie = set.startsWith('__Host-session=;') ? undefined : set.split(';')[0];
      const text = await response.text();
      return { status: response.status, headers: response.headers, set, body: text ? JSON.parse(text) : null };
    },
    signUp: (details = sam) => me.send('POST', '/account', details),
    signIn: (email = sam.email, password = PASSWORD) => me.send('POST', '/session', { email, password }),
    user: async () => (await me.send('GET', '/session')).body.user,
  };
  return me;
}
