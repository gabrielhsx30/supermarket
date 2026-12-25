import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { delay, of } from 'rxjs';

import { VmItem } from '../app/models/vm-item.model';

/** In-memory stand-in for the internal API and ViaCEP. Used only by the "demo" build. */
let nextId = 4;
let items: VmItem[] = [
  { id: 1, name: 'Arroz 5kg', amount: 27.9, quantity: 1 },
  { id: 2, name: 'Feijão preto', amount: 8.49, quantity: 2 },
  { id: 3, name: 'Café 500g', amount: 18.75, quantity: 1 },
];

const addresses: Record<string, object> = {
  '01001000': { logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' },
  '78890000': { logradouro: '', bairro: '', localidade: 'Sorriso', uf: 'MT' },
};

export const fakeApi: HttpInterceptorFn = (req) => {
  const url = new URL(req.urlWithParams);
  const reply = (body: unknown) => of(new HttpResponse({ status: 200, body })).pipe(delay(200));

  if (url.hostname === 'viacep.com.br') {
    return reply(addresses[url.pathname.split('/')[2]] ?? { erro: 'true' });
  }

  const body = req.body as VmItem;
  switch (url.pathname.split('/').pop()) {
    case 'AddItem':
      items = [...items, { ...body, id: nextId++ }];
      break;
    case 'UpdateItem':
      items = items.map((item) => (item.id === body.id ? { ...body } : item));
      break;
    case 'DeleteItem':
      items = items.filter((item) => item.id !== Number(url.searchParams.get('idItem')));
      break;
  }
  return reply({ data: items, message: '', friendlyErrorMessage: '', stackTrace: '' });
};
