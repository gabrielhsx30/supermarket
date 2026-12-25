import type { Config } from '@netlify/functions';
import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';

import { parseOrder } from '../lib/order.mts';

const MAX_BYTES = 20_000;

function reply(status: number, body: object): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

/** Saves an order. There is no way to read orders from outside: see them in the Netlify panel. */
export default async (req: Request): Promise<Response> => {
  // Other sites cannot send JSON here without a CORS permission, which is never given
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return reply(403, { error: 'forbidden' });
  if (!req.headers.get('content-type')?.startsWith('application/json')) {
    return reply(415, { error: 'unsupported_type' });
  }

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return reply(413, { error: 'too_large' });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'invalid_order' });
  }
  const order = parseOrder(body);
  if (!order) return reply(400, { error: 'invalid_order' });

  const id = randomUUID();
  try {
    await getStore('orders').setJSON(id, { ...order, createdAt: new Date().toISOString() });
  } catch (err) {
    console.error('Failed to save order', err);
    return reply(500, { error: 'not_saved' });
  }
  return reply(201, { code: id.slice(0, 8).toUpperCase() });
};

export const config: Config = {
  path: '/api/orders',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 10 },
};
