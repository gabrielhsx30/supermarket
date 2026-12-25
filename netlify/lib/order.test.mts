import test from 'node:test';
import assert from 'node:assert/strict';

import { parseOrder } from './order.mts';

const valid = () => ({
  items: [{ name: 'Arroz', amount: 27.9, quantity: 1 }, { name: 'Feijão', amount: 8.49, quantity: 2 }],
  city: 'São Paulo',
  state: 'SP',
});

test('computes the total and drops everything it does not know', () => {
  const order = parseOrder({ ...valid(), totalCents: 1, address: 'Rua A', admin: true });
  assert.deepEqual(order, {
    items: [
      { name: 'Arroz', cents: 2790, quantity: 1 },
      { name: 'Feijão', cents: 849, quantity: 2 },
    ],
    totalCents: 4488,
    city: 'São Paulo',
    state: 'SP',
  });
});

test('removes control characters from texts', () => {
  assert.equal(parseOrder({ ...valid(), city: 'São\u0000 Paulo\u202e' })?.city, 'São Paulo');
});

test('refuses malformed orders', () => {
  const item = valid().items[0];
  const bad: unknown[] = [
    null, [], 'x', {},
    { ...valid(), state: 'XX' },
    { ...valid(), city: '' },
    { ...valid(), items: [] },
    { ...valid(), items: Array(101).fill(item) },
    { ...valid(), items: [null] },
    { ...valid(), items: [{ ...item, name: 'a'.repeat(81) }] },
    { ...valid(), items: [{ ...item, name: { $gt: '' } }] },
    { ...valid(), items: [{ ...item, amount: -1 }] },
    { ...valid(), items: [{ ...item, amount: '10' }] },
    { ...valid(), items: [{ ...item, quantity: 0 }] },
    { ...valid(), items: [{ ...item, quantity: 1.5 }] },
  ];
  for (const body of bad) assert.equal(parseOrder(body), null, JSON.stringify(body));
});
