import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dex, types, effectiveness } from '../public/pokemon.mjs';

test('dex covers Kanto to Paldea without legendaries or mythicals', () => {
  const count = Object.keys(dex).length;
  assert.ok(count > 850 && count < 1000, `count ${count}`);
  assert.equal(dex[25].name, 'Pikachu');
  for (const id of [144, 145, 146, 150, 151, 251, 384, 483, 1007]) assert.equal(dex[id], undefined, `id ${id}`);
  assert.equal(dex[1008], undefined);
  assert.ok(dex[1000] || dex[906], 'has Paldea species');
});

test('every entry is well formed and has an image', () => {
  for (const card of Object.values(dex)) {
    assert.ok(Number.isInteger(card.power) && card.power >= 45 && card.power <= 99, `power ${card.id}`);
    assert.ok(card.opening >= 1, `opening ${card.id}`);
    assert.ok(card.types.length >= 1 && card.types.every(type => types[type]), `types ${card.id}`);
    assert.ok(existsSync(new URL(`../public/pokemon/${card.id}.webp`, import.meta.url)), `image ${card.id}`);
  }
});

test('type chart includes dark and fairy', () => {
  assert.equal(effectiveness('fairy', { types: ['dragon'] }), 2);
  assert.equal(effectiveness('dragon', { types: ['fairy'] }), 0);
  assert.equal(effectiveness('ghost', { types: ['normal'] }), 0);
  assert.equal(effectiveness('psychic', { types: ['dark'] }), 0);
  assert.equal(effectiveness('steel', { types: ['fairy'] }), 2);
  assert.equal(effectiveness('fire', { types: ['grass', 'steel'] }), 4);
});
