import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getStore } from '@netlify/blobs';
import { BlobsServer } from '@netlify/blobs/server';

import handler from '../functions/orders.mts';

const order = { items: [{ name: 'Arroz', amount: 10, quantity: 2 }], city: 'São Paulo', state: 'SP' };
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
});

test('saves without the address, and stops at the daily limit', async () => {
  const res = await send(JSON.stringify({ ...order, address: 'Rua A' }));
  assert.equal(res.status, 201);
  const { code } = await res.json();

  const store = getStore('orders');
  const [{ key }] = (await store.list()).blobs;
  assert.equal(key.split('/')[1].slice(0, 8).toUpperCase(), code);
  const saved = await store.get(key, { type: 'json' });
  assert.equal(saved.totalCents, 2000);
  assert.ok(!JSON.stringify(saved).includes('Rua A'));

  const day = key.split('/')[0];
  await Promise.all(Array.from({ length: 199 }, (_, i) => store.set(`${day}/x${i}`, '{}')));
  assert.equal((await send(JSON.stringify(order))).status, 429);
});
