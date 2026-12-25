import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';

import handler from '../functions/orders.mts';

const order = {
  id: '3f2b8c1e-5a4d-4e6f-8a7b-9c0d1e2f3a4b',
  items: [{ name: 'Arroz', amount: 10, quantity: 2 }],
  city: 'São Paulo',
  state: 'SP',
};
const day = () => new Date().toISOString().slice(0, 10);
let server: BlobsServer;
let directory: string;

function send(body: string, headers: Record<string, string> = {}): Promise<Response> {
  return handler(
    new Request('https://site.test/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body,
    })
  );
}

/**
 * The real service creates a key at most once (conditional PUT). The local server checks and writes
 * in two steps, so its writes go one at a time to keep the same promise. Reads stay simultaneous.
 */
const realFetch = globalThis.fetch;
let writes: Promise<unknown> = Promise.resolve();
globalThis.fetch = (input, init) => {
  if (init?.method?.toUpperCase() !== 'PUT') return realFetch(input, init);
  const next = writes.then(() => realFetch(input, init));
  writes = next.catch(() => undefined);
  return next;
};

before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'orders-'));
  server = new BlobsServer({ directory, token: 'test' });
  const { port } = await server.start();
  const context = { edgeURL: `http://localhost:${port}`, siteID: 'site', token: 'test' };
  process.env['NETLIFY_BLOBS_CONTEXT'] = Buffer.from(JSON.stringify(context)).toString('base64');
});

after(async () => {
  await server.stop();
  await rm(directory, { recursive: true });
});

test('refuses what does not come from the site as a valid order', async () => {
  const body = JSON.stringify(order);
  assert.equal((await send(body, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await send(body, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await send('x'.repeat(20_001))).status, 413);
  assert.equal((await send('{')).status, 400);
  assert.equal((await send('{}')).status, 400);
  assert.equal((await send(JSON.stringify({ ...order, id: '../x' }))).status, 400);
});

test('saves without the address', async () => {
  const res = await send(JSON.stringify({ ...order, address: 'Rua A' }));
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { code: '3F2B8C1E' });
  const saved = await getStore('orders').get(order.id, { type: 'json' });
  assert.equal(saved.totalCents, 2000);
  assert.ok(!JSON.stringify(saved).includes('Rua A'));
});

test('a retry, or two at once, never creates a second order', async () => {
  const again = await send(JSON.stringify(order));
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), { code: '3F2B8C1E' });

  const body = JSON.stringify({ ...order, id: randomUUID() });
  const both = await Promise.all([send(body), send(body), send(body)]);
  assert.ok(both.every((res) => res.ok));
  assert.equal((await getStore('orders').list()).blobs.length, 2);
  // Repeated requests must not use up the day's slots
  assert.equal((await getStore('order-slots').list()).blobs.length, 2);
});

test('simultaneous orders never go over the daily limit', async () => {
  const slots = getStore('order-slots');
  const used = new Set((await slots.list()).blobs.map(({ key }) => key));
  const free = Array.from({ length: 200 }, (_, n) => `${day()}/${n}`).filter((key) => !used.has(key));
  await Promise.all(free.slice(3).map((key) => slots.set(key, 'x')));

  const burst = await Promise.all(
    Array.from({ length: 12 }, () => send(JSON.stringify({ ...order, id: randomUUID() })))
  );
  const statuses = burst.map((res) => res.status);
  assert.equal(statuses.filter((status) => status === 201).length, 3);
  assert.equal(statuses.filter((status) => status === 429).length, 9);
});
