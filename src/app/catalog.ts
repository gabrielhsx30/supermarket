export interface Product {
  name: string;
  price: number;
}

/** Products that go to the cart with one tap. The prices are examples, not a real store's. */
export const CATALOG: readonly Product[] = [
  { name: 'Arroz 5kg', price: 27.9 },
  { name: 'Feijão preto', price: 8.49 },
  { name: 'Café 500g', price: 18.75 },
  { name: 'Leite 1L', price: 5.49 },
  { name: 'Pão francês 500g', price: 9.9 },
  { name: 'Banana 1kg', price: 6.99 },
  { name: 'Tomate 1kg', price: 8.99 },
  { name: 'Queijo minas 500g', price: 24.9 },
  { name: 'Ovos 12 un.', price: 12.9 },
  { name: 'Farinha de mandioca 1kg', price: 7.89 },
  { name: 'Laranja 1kg', price: 5.99 },
  { name: 'Couve maço', price: 3.99 },
  { name: 'Macarrão 500g', price: 4.79 },
  { name: 'Azeite 500ml', price: 39.9 },
  { name: 'Açúcar 1kg', price: 4.99 },
  { name: 'Sal 1kg', price: 2.99 },
  { name: 'Óleo de soja 900ml', price: 7.99 },
  { name: 'Manteiga 200g', price: 12.49 },
  { name: 'Frango 1kg', price: 16.9 },
  { name: 'Batata 1kg', price: 6.49 },
  { name: 'Cebola 1kg', price: 5.79 },
  { name: 'Maçã 1kg', price: 11.9 },
  { name: 'Detergente 500ml', price: 2.79 },
  { name: 'Papel higiênico 12 un.', price: 21.9 },
];

/** Same product regardless of accents and case. */
export function normalizeName(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function formatMoney(value: number): string {
  return (value ?? 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
