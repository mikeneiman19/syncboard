import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, applyOperation } from '../src/core/board.js';

const meta = { user: 'Ana', at: 1000 };
const note = { type: 'create', id: 'n1', x: 10, y: 20, text: 'Hola' };

test('crear una nota no modifica el estado anterior', () => {
  const result = applyOperation(initialState, note, meta);
  assert.equal(result.state.version, 1);
  assert.deepEqual(initialState.elements, {});
});

test('mover una nota cambia su posición', () => {
  const created = applyOperation(initialState, note, meta).state;
  const result = applyOperation(created, { type: 'move', id: 'n1', x: 50, y: 60 }, meta);
  assert.equal(result.state.elements.n1.x, 50);
  assert.equal(result.state.elements.n1.y, 60);
});

test('no se puede mover una nota borrada', () => {
  const created = applyOperation(initialState, note, meta).state;
  const deleted = applyOperation(created, { type: 'delete', id: 'n1' }, meta).state;
  const result = applyOperation(deleted, { type: 'move', id: 'n1', x: 1, y: 1 }, meta);
  assert.equal(result.ok, false);
});