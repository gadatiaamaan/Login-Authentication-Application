import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../backend/lib/limits.js';
import { visitor } from './server.js';

test('a network that tries many accounts is blocked', async () => {
  const results = [];
  for (let i = 0; i < LIMITS.network.max + 1; i += 10) {
    results.push(...await Promise.all(Array.from({ length: 10 }, (_, j) => (
      visitor().signIn(`person${i + j}@example.com`, 'wrong')
    ))));
  }
  assert.equal(results.filter(({ status }) => status === 401).length, LIMITS.network.max);
  assert.ok(results.at(-1).status === 429);
});
