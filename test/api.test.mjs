import test from 'node:test';
import assert from 'node:assert/strict';
import { roomsApi } from '../api.mjs';
import { dex } from '../public/pokemon.mjs';
import { act, startTournament, createGame, createPlayer, advance, TEAM_SIZE } from '../public/game.mjs';
import { tournamentScores } from '../functions/leaderboard.mjs';

function memoryStore() {
  const rows = new Map();
  return {
    async insert(code, state, expires) {
      if (rows.has(code)) return false;
      rows.set(code, { state: structuredClone(state), expires, version: 0 });
      return true;
    },
    async read(code, now) { const row = rows.get(code); return row?.expires > now ? structuredClone(row) : null; },
    async update(code, version, state, expires) {
      if (rows.get(code)?.version !== version) return false;
      rows.set(code, { state: structuredClone(state), expires, version: version + 1 });
      return true;
    },
  };
}
const call = (store, method, path, body, token) => roomsApi(new Request(`http://x${path}`, {
  method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(body ? { body: JSON.stringify(body) } : {}),
}), store).then(async response => ({ status: response.status, body: await response.json() }));

const ids = Object.keys(dex).map(Number);

test('favorites travel through the rooms API and gate the start', async () => {
  const store = memoryStore();
  const created = await call(store, 'POST', '/api/rooms', { name: 'Ana' });
  assert.equal(created.status, 201);
  const { code, token } = created.body;
  const action = (body, auth = token) => call(store, 'POST', `/api/rooms/${code}/action`, body, auth);
  await action({ action: 'bot' });
  const early = await action({ action: 'start' });
  assert.equal(early.status, 409);
  assert.match(early.body.error, /6 favoritos/);
  const wrong = await action({ action: 'favorites', ids: ids.slice(0, 5) });
  assert.equal(wrong.status, 409);
  const good = await action({ action: 'favorites', ids: ids.slice(0, 6) });
  assert.equal(good.status, 200);
  assert.deepEqual(good.body.game.players[0].favorites, ids.slice(0, 6));
  const started = await action({ action: 'start' });
  assert.equal(started.status, 200);
  assert.equal(started.body.game.phase, 'auction');
  assert.equal(started.body.game.auction.deck, undefined);
});

test('leaderboard still scores group wins and the title', () => {
  const game = createGame(createPlayer('a', 'A'));
  game.players.push(createPlayer('b', 'B'));
  for (const player of game.players) player.team = Array.from({ length: TEAM_SIZE }, () => ({ id: 25, price: 1 }));
  startTournament(game, 0);
  let now = 10_000_000;
  for (let step = 0; step < 500 && game.phase === 'battle'; step++) {
    const { battle } = game;
    if (!battle.winner) {
      for (const id of ['a', 'b']) {
        act(game, id, 'move', { move: 'attack', turn: battle.turn, round: battle.round, match: battle.index }, now);
      }
    } else advance(game, now += 5000);
  }
  assert.equal(game.phase, 'finished');
  const scores = tournamentScores(game, { a: 'uid-a', b: 'uid-b' });
  const champion = game.champion === 'a' ? 'uid-a' : 'uid-b';
  assert.deepEqual(scores.get(champion), { score: 4, wins: 1, titles: 1 });
  assert.deepEqual(scores.get(champion === 'uid-a' ? 'uid-b' : 'uid-a'), { score: 0, wins: 0, titles: 0 });
});
