export interface Order {
  items: { name: string; cents: number; quantity: number }[];
  totalCents: number;
  city: string;
  state: string;
}

const STATES = new Set(
  'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
);

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.replace(/\p{C}/gu, '').trim();
  return clean && clean.length <= max ? clean : null;
}

/** Keeps only the known fields and computes the total here. Returns null when anything is off. */
export function parseOrder(body: any): Order | null {
  const city = text(body?.city, 80);
  const list = body?.items;
  if (!city || !STATES.has(body.state)) return null;
  if (!Array.isArray(list) || list.length < 1 || list.length > 100) return null;

  const items: Order['items'] = [];
  for (const item of list) {
    const name = text(item?.name, 80);
    const cents = typeof item?.amount === 'number' ? Math.round(item.amount * 100) : NaN;
    const quantity = item?.quantity;
    if (!name || !(cents >= 0 && cents <= 100_000_000)) return null;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100_000) return null;
    items.push({ name, cents, quantity });
  }

  const totalCents = items.reduce((sum, item) => sum + item.cents * item.quantity, 0);
  return { items, totalCents, city, state: body.state };
}
