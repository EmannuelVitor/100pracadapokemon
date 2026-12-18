import test from 'node:test';
import assert from 'node:assert/strict';
import { drawGroups, groupRounds, groupSizes, knockoutRound, standings } from '../public/cup.mjs';

const make = (humans, bots) => [
  ...Array.from({ length: humans }, (_, i) => ({ id: `h${i}`, bot: false })),
  ...Array.from({ length: bots }, (_, i) => ({ id: `b${i}`, bot: true })),
];

test('groupSizes', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map(groupSizes), [[], [3], [4], [3, 2], [3, 3], [4, 3], [4, 4]]);
});

test('drawGroups uses every player once and respects sizes', () => {
  for (let n = 3; n <= 8; n++) {
    const players = make(Math.min(2, n), n - Math.min(2, n));
    const groups = drawGroups(players);
    assert.deepEqual(groups.map(group => group.length), groupSizes(n));
    assert.deepEqual(groups.flat().sort(), players.map(player => player.id).sort());
  }
});

test('drawGroups separates two humans when there are two groups', () => {
  for (let run = 0; run < 50; run++) {
    const [first, second] = drawGroups(make(2, 6));
    assert.equal(first.filter(id => id.startsWith('h')).length, 1);
    assert.equal(second.filter(id => id.startsWith('h')).length, 1);
  }
});

test('groupRounds is a round robin with no repeats per round', () => {
  for (const groups of [[['a', 'b', 'c']], [['a', 'b', 'c', 'd']], [['a', 'b', 'c'], ['d', 'e']], [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h']]]) {
    const rounds = groupRounds(groups);
    const seen = new Set();
    for (const round of rounds) {
      const busy = new Set();
      for (const { group, players } of round) {
        assert.ok(players.every(Boolean), 'no null players');
        assert.ok(players.every(id => groups[group].includes(id)));
        for (const id of players) { assert.ok(!busy.has(id)); busy.add(id); }
        seen.add([...players].sort().join('-'));
      }
    }
    const expected = groups.reduce((sum, group) => sum + group.length * (group.length - 1) / 2, 0);
    assert.equal(seen.size, expected);
    assert.equal(rounds.flat().length, expected);
  }
});

test('standings: points, then hp difference, then draw order', () => {
  const matches = [
    { players: ['a', 'b'], winner: 'a', hp: [50, 0] },
    { players: ['a', 'c'], winner: 'c', hp: [0, 10] },
    { players: ['b', 'c'], winner: 'b', hp: [30, 0] },
  ];
  // every player has one win; hp difference: a 50-10=40, b 30-50=-20, c 10-30=-20 ... b and c tie, order decides
  assert.deepEqual(standings(matches, ['a', 'b', 'c']), ['a', 'b', 'c']);
  assert.deepEqual(standings(matches, ['a', 'c', 'b']), ['a', 'c', 'b']);
  assert.deepEqual(standings([{ players: ['x', 'y'], winner: null }], ['x', 'y']), ['x', 'y']);
});

test('knockoutRound crosses groups', () => {
  assert.deepEqual(knockoutRound([['a', 'b', 'c']], [['b', 'a', 'c']]), { name: 'Final', pairs: [['b', 'a']] });
  assert.deepEqual(knockoutRound([['a', 'b'], ['c', 'd']], [['a', 'b'], ['c', 'd']]),
    { name: 'Semifinal', pairs: [['a', 'd'], ['c', 'b']] });
});
