import test from 'node:test';
import assert from 'node:assert/strict';
import { isRoomCode, isUserName, isCursor } from '../src/core/validation.js';

test('valida códigos de sala y nombres', () => {
  assert.equal(isRoomCode('ABC123'), true);
  assert.equal(isRoomCode('a!'), false);
  assert.equal(isUserName('   '), false);
});

test('rechaza posiciones de cursor inválidas', () => {
  assert.equal(isCursor({ x: 10, y: 20 }), true);
  assert.equal(isCursor({ x: 'hola', y: 20 }), false);
});