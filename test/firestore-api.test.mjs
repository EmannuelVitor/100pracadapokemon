import test from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../lib/firestore-api.mjs';
import { dex } from '../public/pokemon.mjs';

// Firestore mínimo em memória: só o que o roteador usa.
function fakeFirestore() {
  const data = new Map();
  const doc = (collection, id) => {
    const key = `${collection}/${id}`;
    return {
      key,
      async create(value) { if (data.has(key)) throw Object.assign(new Error('exists'), { code: 6 }); data.set(key, { ...value }); },
      async get() { return { data: () => (data.has(key) ? { ...data.get(key) } : undefined), updateTime: 0 }; },
      async set(value, { merge } = {}) { data.set(key, { ...(merge ? data.get(key) : {}), ...value }); },
    };
  };
  return {
    collection: name => ({ doc: id => doc(name, id) }),
    async runTransaction(work) {
      const writes = [];
      const result = await work({
        get: ref => ref.get(),
        update: (ref, value) => writes.push([ref.key, value]),
      });
      if (result !== false) for (const [key, value] of writes) data.set(key, { ...data.get(key), ...value });
      return result;
    },
  };
}
const Timestamp = { fromMillis: ms => ({ toMillis: () => ms }) };
const auth = { verifyIdToken: async () => { throw Object.assign(new Error('bad'), { code: 'auth/argument-error' }); } };
const router = createRouter({ db: fakeFirestore(), auth, Timestamp, FieldValue: { increment: n => ({ n }) } });
const call = (method, path, body, token) => router(new Request(`http://x${path}`, {
  method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(body ? { body: JSON.stringify(body) } : {}),
})).then(async response => ({ status: response.status, body: await response.json() }));

test('creates a room, takes favorites and starts through the Firestore router', async () => {
  const created = await call('POST', '/api/rooms', { name: 'Ana' });
  assert.equal(created.status, 201);
  const { code, token } = created.body;
  const ids = Object.keys(dex).map(Number).slice(0, 6);
  assert.equal((await call('POST', `/api/rooms/${code}/action`, { action: 'bot' }, token)).status, 200);
  assert.equal((await call('POST', `/api/rooms/${code}/action`, { action: 'favorites', ids }, token)).status, 200);
  const started = await call('POST', `/api/rooms/${code}/action`, { action: 'start' }, token);
  assert.equal(started.status, 200);
  assert.equal(started.body.game.phase, 'auction');
  const read = await call('GET', `/api/rooms/${code}`, null, token);
  assert.equal(read.body.game.phase, 'auction');
});

test('profile and unknown routes need a valid account or return 404', async () => {
  assert.equal((await call('GET', '/api/profile')).status, 401);
  assert.equal((await call('GET', '/api/profile', null, 'nope')).status, 401);
  assert.equal((await call('GET', '/api/missing')).status, 404);
});
