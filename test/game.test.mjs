import test from 'node:test';
import assert from 'node:assert/strict';
import { dex } from '../public/pokemon.mjs';
import {
  act, addBot, advance, createGame, createPlayer, FAVORITES, GROUP_TURN_LIMIT, KNOCKOUT_TURN_LIMIT,
  snapshot, startGame, startTournament, TEAM_SIZE, TURN_TIME,
} from '../public/game.mjs';

const ids = Object.keys(dex).map(Number);
const originalRandom = Math.random;
function seed(value) {
  let state = value >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
test.afterEach(() => { Math.random = originalRandom; });

const favs = start => ids.slice(start, start + FAVORITES);
const human = (id, start = 0) => ({ ...createPlayer(id, id), favorites: favs(start) });
const withTeam = (player, team) => ({ ...player, team: team.map(id => ({ id, price: 10 })) });

function lobby(humans, bots = 0) {
  const game = createGame(human('h0', 0));
  for (let i = 1; i < humans; i++) game.players.push(human(`h${i}`, i * 10));
  for (let i = 0; i < bots; i++) addBot(game);
  return game;
}

function playOut(game, limit = 20000) {
  let now = 1_000_000;
  for (let step = 0; step < limit && game.phase !== 'finished'; step++) {
    now += 4000;
    advance(game, now);
  }
  assert.equal(game.phase, 'finished', 'game must finish');
}

test('favorites are validated and only accepted in the lobby', () => {
  const game = lobby(1);
  const good = favs(5);
  assert.equal(act(game, 'h0', 'favorites', { ids: good }, 0), undefined);
  assert.deepEqual(game.players[0].favorites, good);
  const bad = 'Escolha 6 Pokémon diferentes.';
  assert.equal(act(game, 'h0', 'favorites', { ids: good.slice(1) }, 0), bad);
  assert.equal(act(game, 'h0', 'favorites', { ids: [...good, ids[40]] }, 0), bad);
  assert.equal(act(game, 'h0', 'favorites', { ids: [good[0], good[0], ...good.slice(2)] }, 0), bad);
  assert.equal(act(game, 'h0', 'favorites', { ids: [...good.slice(1), 150] }, 0), bad);
  assert.equal(act(game, 'h0', 'favorites', { ids: [...good.slice(1), '25'] }, 0), bad);
  assert.equal(act(game, 'h0', 'favorites', 'x', 0), bad);
  addBot(game);
  startGame(game, 0);
  assert.equal(act(game, 'h0', 'favorites', { ids: favs(9) }, 0), 'Os favoritos só mudam na sala de espera.');
});

test('start is blocked until every human has six favorites', () => {
  const game = createGame(createPlayer('h0', 'Ana'));
  addBot(game);
  assert.equal(startGame(game, 0), 'Todos os treinadores precisam escolher 6 favoritos.');
  assert.equal(game.phase, 'lobby');
});

test('bots receive six favorites', () => {
  const game = lobby(1, 1);
  assert.equal(game.players[1].favorites.length, FAVORITES);
  assert.equal(new Set(game.players[1].favorites).size, FAVORITES);
});

test('deck holds every favorite once plus filler', () => {
  seed(1);
  const game = lobby(2, 1);
  game.players[1].favorites = [...game.players[0].favorites.slice(0, 3), ...favs(300).slice(0, 3)];
  startGame(game, 0);
  const deck = game.auction.deck;
  assert.equal(new Set(deck).size, deck.length);
  for (const player of game.players) for (const id of player.favorites) assert.ok(deck.includes(id));
  const unique = new Set(game.players.flatMap(player => player.favorites)).size;
  assert.equal(deck.length, unique + 12);
  assert.ok(deck.every(id => dex[id]));
  assert.equal(snapshot(game, 'h0').auction.deck, undefined);
});

test('deck is large enough for eight players with identical favorites', () => {
  seed(2);
  const game = createGame({ ...createPlayer('h0', 'h0'), favorites: favs(0) });
  for (let i = 1; i < 8; i++) game.players.push({ ...createPlayer(`h${i}`, `h${i}`), favorites: favs(0) });
  startGame(game, 0);
  assert.ok(game.auction.deck.length >= 8 * TEAM_SIZE);
  playOut(game);
  assert.ok(game.players.every(player => player.team.length === TEAM_SIZE && player.team.every(card => dex[card.id])));
});

test('opening bid is at least one coin', () => {
  seed(3);
  const game = lobby(1, 1);
  startGame(game, 0);
  assert.ok(game.auction.opening >= 1);
});

test('bots stay cheap: at most two bids per lot and a modest ceiling', () => {
  let highest = 0;
  for (let run = 1; run <= 20; run++) {
    seed(run);
    const game = lobby(1, 7);
    startGame(game, 0);
    let now = 0;
    while (game.phase === 'auction') {
      now += 500;
      advance(game, now);
      const lot = game.auction;
      if (lot && game.phase === 'auction') {
        assert.ok(lot.botBids <= 2, `botBids ${lot.botBids}`);
        highest = Math.max(highest, lot.amount);
      }
    }
  }
  assert.ok(highest <= 40, `highest bot bid ${highest}`);
});

test('a human beats a bot with the same team most of the time', () => {
  let wins = 0;
  const runs = 200;
  for (let run = 1; run <= runs; run++) {
    seed(run);
    const game = createGame(withTeam(human('h0'), [6, 9, 3]));
    addBot(game);
    game.players[1].team = [{ id: 6, price: 1 }, { id: 9, price: 1 }, { id: 3, price: 1 }];
    startTournament(game, 0);
    playOut(game);
    if (game.champion === 'h0') wins++;
  }
  assert.ok(wins / runs >= 0.65, `win rate ${wins / runs}`);
});

function equalTeams(game) {
  const pool = ids.filter(id => dex[id].power >= 62 && dex[id].power <= 78);
  for (const player of game.players) {
    player.team = Array.from({ length: TEAM_SIZE }, () => ({ id: pool[Math.floor(Math.random() * pool.length)], price: 10 }));
  }
}

test('the cup finishes for two to eight players with valid pairings', () => {
  for (let n = 2; n <= 8; n++) {
    seed(100 + n);
    const game = lobby(Math.min(2, n), n - Math.min(2, n));
    equalTeams(game);
    startTournament(game, 0);
    playOut(game);
    assert.ok(game.champion);
    const names = game.tournament.rounds.map(round => round.name);
    assert.equal(names.at(-1), 'Final');
    if (n === 2) assert.deepEqual(names, ['Final']);
    if (n >= 5) assert.ok(names.includes('Semifinal'));
    if (n >= 3) assert.ok(names[0].startsWith('Fase de grupos'));
    for (const round of game.tournament.rounds) for (const match of round.matches) {
      assert.ok(match.players.every(Boolean));
      assert.notEqual(match.players[0], match.players[1]);
      assert.ok(match.winner && match.players.includes(match.winner));
    }
  }
});

test('turn limits differ between group stage and knockout', () => {
  assert.equal(GROUP_TURN_LIMIT, 10);
  assert.equal(KNOCKOUT_TURN_LIMIT, 24);
  seed(7);
  const game = lobby(1, 3);
  equalTeams(game);
  startTournament(game, 0);
  const humanMatch = game.battle;
  if (humanMatch) assert.equal(humanMatch.limit, game.tournament.rounds[humanMatch.round].stage === 'group' ? 10 : 24);
  playOut(game);
});

test('moves are checked against the current round and match', () => {
  seed(9);
  const game = lobby(2);
  equalTeams(game);
  startTournament(game, 0);
  const battle = game.battle;
  const base = { move: 'attack', turn: battle.turn, round: battle.round, match: battle.index };
  assert.equal(act(game, 'h0', 'move', { ...base, round: battle.round + 1 }, 1), 'Esse turno já encerrou.');
  assert.equal(act(game, 'h0', 'move', base, 1), undefined);
  assert.equal(act(game, 'h0', 'move', base, 1), 'Você já escolheu ou está assistindo a este duelo.');
});

test('two humans meet in the final against six bots most of the time', () => {
  let finals = 0;
  const runs = 40;
  for (let run = 1; run <= runs; run++) {
    seed(1000 + run);
    const game = lobby(2, 6);
    equalTeams(game);
    startTournament(game, 0);
    playOut(game);
    const final = game.tournament.rounds.at(-1).matches[0];
    if (final.players.every(id => id.startsWith('h'))) finals++;
  }
  assert.ok(finals / runs >= 0.6, `human final rate ${finals / runs}`);
});

test('a full game from the lobby reaches a champion', () => {
  seed(11);
  const game = lobby(2, 2);
  assert.equal(startGame(game, 0), undefined);
  playOut(game);
  assert.ok(game.champion);
  assert.ok(TURN_TIME > 0);
});
