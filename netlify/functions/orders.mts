import type { Config } from '@netlify/functions';
import { getStore, type Store } from '@netlify/blobs';

import { parseOrder } from '../lib/order.mts';

const MAX_BYTES = 20_000;
/** Stops a flood from filling the storage, whatever address it comes from. */
const MAX_PER_DAY = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function reply(status: number, body: object): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

/** Takes one of the day's numbered slots. Each can be created only once, even by simultaneous orders. */
async function reserveSlot(slots: Store, day: string, id: string): Promise<string | null> {
  const { blobs } = await slots.list({ prefix: `${day}/` });
  const taken = new Set(blobs.map(({ key }) => key));
  for (let n = 0; n < MAX_PER_DAY; n++) {
    const key = `${day}/${n}`;
    if (!taken.has(key) && (await slots.set(key, id, { onlyIfNew: true })).modified) return key;
  }
  return null;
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

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'invalid_order' });
  }
  const order = parseOrder(body);
  if (!order) return reply(400, { error: 'invalid_order' });

  // The page repeats the id when it retries, so a lost answer never turns into a second order
  const id = body.id;
  if (typeof id !== 'string' || !UUID.test(id)) return reply(400, { error: 'invalid_order' });
  const saved = { code: id.slice(0, 8).toUpperCase() };

  try {
    const orders = getStore('orders');
    if (await orders.getMetadata(id)) return reply(200, saved);

    const createdAt = new Date().toISOString();
    const slots = getStore('order-slots');
    const slot = await reserveSlot(slots, createdAt.slice(0, 10), id);
    if (!slot) return reply(429, { error: 'daily_limit' });
    const { modified } = await orders.setJSON(id, { ...order, createdAt }, { onlyIfNew: true });
    // The same order arrived twice at once and the other one saved it: give this slot back
    if (!modified) await slots.delete(slot);
  } catch (err) {
    console.error('Failed to save order', err);
    return reply(500, { error: 'not_saved' });
  }
  return reply(201, saved);
};

export const config: Config = {
  path: '/api/orders',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 10 },
};
