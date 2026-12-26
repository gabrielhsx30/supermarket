import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { App } from './app';
import { CATALOG, normalizeName } from './catalog';
import { VmItem } from './models/vm-item.model';

const API = 'https://localhost:7256/api/Supermarket';
const ORDERS = '/api/orders';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let app: App;
  let http: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;

  async function render(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function flushList(items: VmItem[]): void {
    http.expectOne(`${API}/GetItems`).flush({ data: items });
  }

  function type(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    localStorage.removeItem('supermarket.animations');
    spyOn(console, 'error');
    fixture = TestBed.createComponent(App);
    app = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    flushList([
      { id: 1, name: 'Arroz', amount: 10, quantity: 2 },
      { id: 2, name: 'Feijão', amount: 5, quantity: 1 },
    ]);
    await render();
  });

  afterEach(() => http.verify());

  describe('editing', () => {
    async function startEdit(): Promise<HTMLInputElement[]> {
      el().querySelector<HTMLButtonElement>('.edit-btn')!.click();
      await render();
      return Array.from(el().querySelectorAll<HTMLInputElement>('.product input'));
    }

    it('sends the values typed in the row', async () => {
      const [name, amount, quantity] = await startEdit();
      type(name, 'Arroz integral');
      type(amount, '12.5');
      type(quantity, '3');
      el().querySelector<HTMLButtonElement>('.edit [type=submit]')!.click();

      const req = http.expectOne(`${API}/UpdateItem`);
      expect(req.request.body).toEqual({ id: 1, name: 'Arroz integral', amount: 12.5, quantity: 3 });
      req.flush({});
      flushList([]);
    });

    it('does not touch the list or the "add" form until saved', async () => {
      const [name] = await startEdit();
      type(name, 'Outro');
      expect(app.items[0].name).toBe('Arroz');
      expect(app.name).toBe('');
    });

    it('can be cancelled', async () => {
      await startEdit();
      el().querySelector<HTMLButtonElement>('.edit .btn-plain')!.click();
      await render();
      expect(el().querySelectorAll('.product input').length).toBe(0);
    });

    it('rejects renaming to another existing product', async () => {
      const [name] = await startEdit();
      type(name, 'feijao');
      app.saveEdit(app.items[0]);
      http.expectNone(`${API}/UpdateItem`);
      expect(app.toasts.length).toBe(1);
    });
  });

  const prices: [string, number | null][] = [
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1234.56', 1234.56],
    ['1234,56', 1234.56],
    ['1.234', 1234],
    ['1.234.567', 1234567],
    ['R$ 9,90', 9.9],
    ['0.500', 0.5],
    ['-5', null],
    ['1,2,3', null],
    ['abc', null],
  ];
  prices.forEach(([raw, expected]) =>
    it(`parses the price "${raw}" as ${expected}`, () => {
      app.priceString = raw;
      app.formatPrice();
      expect(app.price).toBe(expected);
    }),
  );

  it('stays loading until the list is refreshed and restores the default quantity', () => {
    app.name = 'Café';
    app.priceString = '20,00';
    app.addProduct();
    http.expectOne(`${API}/AddItem`).flush({});
    expect(app.isLoading).toBeTrue();
    flushList([]);
    expect(app.isLoading).toBeFalse();
    expect(app.quantity).toBe(1);
  });

  it('shows the subtotal of each product', () => {
    expect(el().querySelector('.product .foot')!.textContent).toContain('R$ 20,00');
  });

  describe('picking from the catalog', () => {
    const milk = { name: 'Leite 1L', price: 5.49 };

    for (const place of ['app-marquee', 'app-shelf']) {
      it(`adds the product already priced from ${place}`, () => {
        el().querySelector<HTMLButtonElement>(`${place} button`)!.click();
        const req = http.expectOne(`${API}/AddItem`);
        expect(req.request.body).toEqual({ name: 'Arroz 5kg', amount: 27.9, quantity: 1 });
        req.flush({});
        flushList([...app.items, { id: 3, name: 'Arroz 5kg', amount: 27.9, quantity: 1 }]);
        expect(app.getTotalAmount()).toBeCloseTo(52.9);
      });
    }

    it('adds units, not rows, when tapped twice before the first answer', () => {
      app.pick(milk);
      app.pick(milk);
      http.expectOne(`${API}/AddItem`).flush({});
      flushList([{ id: 3, name: 'Leite 1L', amount: 5.49, quantity: 1 }]);
      const req = http.expectOne(`${API}/UpdateItem`);
      expect(req.request.body).toEqual({ id: 3, name: 'Leite 1L', amount: 5.49, quantity: 2 });
      req.flush({});
      flushList([{ id: 3, name: 'Leite 1L', amount: 5.49, quantity: 2 }]);
      expect(app.getTotalAmount()).toBeCloseTo(10.98);
    });

    it('forgets the waiting taps when the API fails', () => {
      app.pick(milk);
      app.pick(milk);
      http.expectOne(`${API}/AddItem`).flush(null, { status: 500, statusText: 'x' });
      expect(app.isLoading).toBeFalse();
      expect(app.toasts[0].success).toBeFalse();
    });

    it('has a unique name and a price above zero for every product', () => {
      expect(new Set(CATALOG.map((p) => normalizeName(p.name))).size).toBe(CATALOG.length);
      expect(CATALOG.every((p) => p.price > 0)).toBeTrue();
    });
  });

  it('lets the visitor turn the animations off and back on, and remembers it', async () => {
    const root = document.documentElement;
    const button = el().querySelector<HTMLButtonElement>('.motion')!;
    const calm = root.classList.contains('calm');
    button.click();
    await render();
    expect(root.classList.contains('calm')).toBe(!calm);
    expect(localStorage.getItem('supermarket.animations')).toBe(calm ? 'on' : 'off');
    button.click();
    await render();
    expect(root.classList.contains('calm')).toBe(calm);
  });

  it('closes the checkout when the last product is deleted', () => {
    app.finishPurchase();
    app.deleteProduct(1);
    http.expectOne(`${API}/DeleteItem?idItem=1`).flush({});
    flushList([]);
    expect(app.showAddressForm).toBeFalse();
  });

  describe('checkout', () => {
    const viaCep = (cep: string) => `https://viacep.com.br/ws/${cep}/json/`;
    const full = { logradouro: 'Praça da Sé', bairro: 'Sé', localidade: 'São Paulo', uf: 'SP' };

    beforeEach(async () => {
      app.finishPurchase();
      await render();
    });

    async function lookup(cep: string, body: object): Promise<void> {
      type(el().querySelector<HTMLInputElement>('#cep')!, cep);
      http.expectOne(viaCep(cep)).flush(body);
      await render();
      await render();
    }

    it('looks up the address on the 8th digit, once, and formats the CEP', async () => {
      const cep = el().querySelector<HTMLInputElement>('#cep')!;
      type(cep, '0100100');
      http.expectNone(() => true);
      type(cep, '01.001-000');
      cep.dispatchEvent(new Event('blur'));
      http.expectOne(viaCep('01001000')).flush(full);
      await render();
      expect(app.cep).toBe('01001-000');
      expect(app.city).toBe('São Paulo');
    });

    it('lets the whole address be typed when the lookup is down', async () => {
      type(el().querySelector<HTMLInputElement>('#cep')!, '01001000');
      for (let attempt = 0; attempt < 2; attempt++) {
        http.expectOne(viaCep('01001000')).error(new ProgressEvent('error'));
      }
      await render();
      await render();
      for (const [name, value] of [['address', 'Rua A'], ['city', 'São Paulo'], ['state', 'sp'], ['number', '1']]) {
        const input = el().querySelector<HTMLInputElement>(`.address input[name="${name}"]`)!;
        expect(input.readOnly).toBeFalse();
        type(input, value);
      }
      app.confirmPurchase();
      expect(app.state).toBe('SP');
      for (const id of [1, 2]) http.expectOne(`${API}/DeleteItem?idItem=${id}`).flush({});
      flushList([]);
      expect(app.toasts[0].success).toBeTrue();
    });

    it('tries the lookup again when the connection drops', async () => {
      type(el().querySelector<HTMLInputElement>('#cep')!, '01001000');
      http.expectOne(viaCep('01001000')).error(new ProgressEvent('error'));
      http.expectOne(viaCep('01001000')).flush(full);
      await render();
      expect(app.city).toBe('São Paulo');
      expect(app.typeAddress).toBeFalse();
    });

    it('explains what is missing instead of locking the button', () => {
      app.confirmPurchase();
      expect(app.toasts[0].text).toBe('Informe um CEP válido.');
    });

    it('leaves a single way to confirm while the address is open', async () => {
      expect(el().querySelector('.summary button')).toBeNull();
      app.showAddressForm = false;
      fixture.changeDetectorRef.markForCheck();
      await render();
      expect(el().querySelector('.summary button')).not.toBeNull();
    });

    it('does not alert when leaving an empty CEP', async () => {
      await app.fetchAddressByCep();
      expect(app.toasts).toEqual([]);
    });

    it('drops the previous address as soon as the CEP changes', async () => {
      await lookup('01001000', full);
      expect(app.address).toBe('Praça da Sé');
      type(el().querySelector<HTMLInputElement>('#cep')!, '0100100');
      expect(app.address).toBe('');
    });

    it('ignores a late answer for a CEP that is no longer typed', async () => {
      app.cep = '01001000';
      const first = app.fetchAddressByCep();
      app.cep = '20040002';
      const second = app.fetchAddressByCep();
      http.expectOne(viaCep('20040002')).flush({ ...full, localidade: 'Rio de Janeiro' });
      http.expectOne(viaCep('01001000')).flush(full);
      await Promise.all([first, second]);
      expect(app.city).toBe('Rio de Janeiro');
    });

    it('lets the street be typed when the CEP covers a whole city', async () => {
      await lookup('78890000', { logradouro: '', bairro: '', localidade: 'Sorriso', uf: 'MT' });
      const street = el().querySelector<HTMLInputElement>('input[name="address"]')!;
      expect(street.readOnly).toBeFalse();
      type(street, 'Rua A');
      await render();
      expect(street.readOnly).toBeFalse();
      expect(app.address).toBe('Rua A');
    });

    it('empties the cart in the API, so products do not come back', () => {
      Object.assign(app, { cep: '01001000', address: 'x', city: 'x', state: 'SP', number: '1' });
      app.confirmPurchase();
      http.expectOne(`${API}/DeleteItem?idItem=1`).flush({});
      http.expectOne(`${API}/DeleteItem?idItem=2`).flush({});
      flushList([]);
      expect(app.toasts[0]).toEqual({ text: 'Compra finalizada! Total: R$ 25,00', success: true });
      expect(app.showAddressForm).toBeFalse();
    });

    describe('when the cart is only partly emptied', () => {
      beforeEach(() => {
        Object.assign(app, { cep: '01001000', address: 'x', city: 'x', state: 'SP', number: '1' });
        app.confirmPurchase();
        http.expectOne(`${API}/DeleteItem?idItem=1`).flush({});
        http.expectOne(`${API}/DeleteItem?idItem=2`).flush(null, { status: 500, statusText: 'x' });
      });

      it('restores the removed products and does not report success', () => {
        const req = http.expectOne(`${API}/AddItem`);
        expect(req.request.body).toEqual({ name: 'Arroz', amount: 10, quantity: 2 });
        req.flush({});
        flushList([
          { id: 2, name: 'Feijão', amount: 5, quantity: 1 },
          { id: 3, name: 'Arroz', amount: 10, quantity: 2 },
        ]);
        expect(app.toasts[0].success).toBeFalse();
        expect(app.getTotalAmount()).toBe(25);
        expect(app.showAddressForm).toBeTrue();
      });

      it('names the products that could not be restored', () => {
        http.expectOne(`${API}/AddItem`).flush(null, { status: 500, statusText: 'x' });
        flushList([{ id: 2, name: 'Feijão', amount: 5, quantity: 1 }]);
        expect(app.toasts[0].text).toContain('Arroz');
      });
    });

    describe('when orders are saved', () => {
      const cart = [
        { name: 'Arroz', amount: 10, quantity: 2 },
        { name: 'Feijão', amount: 5, quantity: 1 },
      ];

      beforeEach(() => {
        Object.assign(app.orders, { enabled: true, url: ORDERS });
        Object.assign(app, { cep: '01001000', address: 'Rua A', city: 'São Paulo', state: 'SP', number: '1' });
        app.confirmPurchase();
        for (const id of [1, 2]) http.expectOne(`${API}/DeleteItem?idItem=${id}`).flush({});
      });

      it('shows the code and sends neither street nor number', () => {
        const req = http.expectOne(ORDERS);
        expect(req.request.body).toEqual({
          id: jasmine.any(String),
          items: cart,
          city: 'São Paulo',
          state: 'SP',
        });
        req.flush({ code: 'A1B2C3D4' });
        flushList([]);
        expect(app.toasts[0]).toEqual({ text: 'Pedido A1B2C3D4 salvo! Total: R$ 25,00', success: true });
      });

      it('puts the products back when the order is not saved', () => {
        const lost = http.expectOne(ORDERS);
        lost.error(new ProgressEvent('error'));
        for (const item of cart) {
          http.expectOne((r) => r.url === `${API}/AddItem` && r.body.name === item.name).flush({});
        }
        // The API may return them in another order
        flushList([{ ...cart[1], id: 3 }, { ...cart[0], id: 4 }]);
        expect(app.toasts[0].success).toBeFalse();
        expect(app.items.length).toBe(2);
        expect(app.showAddressForm).toBeTrue();

        // Trying again repeats the id, so the server can tell it is the same order
        app.confirmPurchase();
        for (const id of [3, 4]) http.expectOne(`${API}/DeleteItem?idItem=${id}`).flush({});
        const retry = http.expectOne(ORDERS);
        expect(retry.request.body).toEqual(lost.request.body);
        retry.flush({ code: 'A1B2C3D4' });
        flushList([]);
        expect(app.toasts[0].success).toBeTrue();
      });
    });

    it('keeps the cart as it is when nothing could be removed', () => {
      Object.assign(app, { cep: '01001000', address: 'x', city: 'x', state: 'SP', number: '1' });
      app.confirmPurchase();
      for (const id of [1, 2]) {
        http.expectOne(`${API}/DeleteItem?idItem=${id}`).flush(null, { status: 500, statusText: 'x' });
      }
      http.expectNone(`${API}/AddItem`);
      flushList(app.items);
      expect(app.items.length).toBe(2);
      expect(app.toasts[0].success).toBeFalse();
    });
  });
});
