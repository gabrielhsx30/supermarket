import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Orders } from './services/orders';
import { Supermarket } from './services/supermarket';
import { Product, formatMoney, normalizeName } from './catalog';
import { VmItem } from './models/vm-item.model';
import { VmResult } from './models/vm-result.model';
import { Contact } from './components/contact';
import { Hero } from './components/hero';
import { Marquee } from './components/marquee';
import { Nav } from './components/nav';
import { Project } from './components/project';
import { Shelf } from './components/shelf';
import { Story } from './components/story';
import { Bump } from './motion/bump';
import { Motion } from './motion/motion';
import { Reveal } from './motion/reveal';
import { HttpClient } from '@angular/common/http';
import { catchError, defaultIfEmpty, forkJoin, lastValueFrom, map, of, retry, timeout } from 'rxjs';


const STATES = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, Nav, Hero, Marquee, Shelf, Story, Project, Contact, Reveal, Bump],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit {
  private readonly motion = inject(Motion);
  readonly orders = inject(Orders);

  name = '';
  price: number | null = 0;
  priceString = '';
  quantity: number | null = 1;
  items: VmItem[] = [];
  /** Copy of the row being edited, so the list only changes after saving. */
  draft: VmItem | null = null;
  isLoading = false;
  /** Products tapped while another call was running. */
  private picked: Product[] = [];
  /** Holds at most one message; a new object restarts its animation. */
  toasts: { text: string; success: boolean }[] = [];

  // Address form
  showAddressForm = false;
  cep = '';
  address = '';
  neighborhood = '';
  city = '';
  state = '';
  number = '';
  complement = '';
  addressFound = false;
  streetMissing = false;
  neighborhoodMissing = false;
  /** The lookup is down: the visitor fills in the whole address. */
  typeAddress = false;
  /** CEP being looked up, or ''. */
  lookingUp = '';

  constructor(private supermarket: Supermarket,
    private http: HttpClient
  ) { }

  ngOnInit(): void {
    this.loadItems();
  }

  /** ---------- FORMATTING ---------- */
  formatPrice(): void {
    this.price = this.parsePriceFromString(this.priceString);
  }

  private parsePriceFromString(raw: string): number | null {
    let s = (raw ?? '').replace(/R\$|\s/g, '');
    // "1.234" and "1.234.567" use the dot as the pt-BR thousands separator
    if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    } else if (s.includes(',') && s.includes('.')) {
      // With both separators, the last one marks the decimals
      const thousands = s.lastIndexOf(',') > s.lastIndexOf('.') ? '.' : ',';
      s = s.split(thousands).join('');
    }
    s = s.replace(',', '.');
    return /^(\d+\.?\d*|\.\d+)$/.test(s) ? Number.parseFloat(s) : null;
  }

  readonly formatMoney = formatMoney;

  /** ---------- LOAD ITEMS ---------- */
  loadItems(): void {
    this.isLoading = true;
    this.supermarket.getItems().subscribe({
      next: (res: VmResult) => {
        this.items = (res?.data ?? []) as VmItem[];
        if (this.items.length === 0) this.showAddressForm = false;
        this.isLoading = false;
        this.addNextPicked();
      },
      error: (err) => this.fail('Não foi possível carregar o carrinho. Tente de novo em instantes.', err),
    });
  }

  /** ---------- ADD PRODUCT ---------- */
  addProduct(): void {
    if (this.isLoading) return;
    this.price = this.parsePriceFromString(this.priceString);
    const payload = this.buildPayload(this.name, this.price, this.quantity);
    if (!payload) return;

    this.isLoading = true;
    this.supermarket.addItem(payload).subscribe({
      next: () => {
        this.resetForm();
        this.loadItems();
      },
      error: (err) => this.fail('Não foi possível adicionar o produto. Tente de novo.', err),
    });
  }

  /** Puts one unit of a catalog product in the cart, already priced. */
  pick(product: Product): void {
    this.picked.push(product);
    this.addNextPicked();
  }

  /** One at a time, so tapping twice quickly adds two units instead of two rows. */
  private addNextPicked(): void {
    if (this.isLoading) return;
    const product = this.picked.shift();
    if (!product) return;

    const name = normalizeName(product.name);
    const current = this.items.find((item) => normalizeName(item.name ?? '') === name);

    this.isLoading = true;
    const call = current?.id
      ? this.supermarket.updateItem({
          id: current.id,
          name: current.name,
          amount: current.amount,
          quantity: current.quantity + 1,
        })
      : this.supermarket.addItem({ name: product.name, amount: product.price, quantity: 1 });
    call.subscribe({
      next: () => {
        // An open edit of this product would save the old quantity back
        if (current && this.draft && this.draft.id === current.id) this.draft.quantity = current.quantity + 1;
        this.notify(`${product.name} no carrinho.`, true);
        this.loadItems();
      },
      error: (err) => this.fail('Não foi possível adicionar o produto. Tente de novo.', err),
    });
  }

  /** ---------- EDIT PRODUCT ---------- */
  editProduct(item: VmItem): void {
    this.draft = { ...item };
  }

  cancelEdit(): void {
    this.draft = null;
  }

  saveEdit(item: VmItem): void {
    if (this.isLoading || !this.draft || !item.id) return;
    const { name, amount, quantity } = this.draft;
    const payload = this.buildPayload(name, amount, quantity, item.id);
    if (!payload) return;

    this.isLoading = true;
    this.supermarket.updateItem({ id: item.id, ...payload }).subscribe({
      next: () => {
        this.cancelEdit();
        this.loadItems();
      },
      error: (err) => this.fail('Não foi possível salvar as alterações. Tente de novo.', err),
    });
  }

  /** ---------- DELETE PRODUCT ---------- */
  deleteProduct(id: number): void {
    if (this.isLoading) return;

    this.isLoading = true;
    this.supermarket.deleteItem(id).subscribe({
      next: () => {
        if (this.draft?.id === id) this.cancelEdit();
        this.loadItems();
      },
      error: (err) => this.fail('Não foi possível excluir o produto. Tente de novo.', err),
    });
  }

  /** ---------- CHECKOUT ---------- */
  finishPurchase(): void {
    if (this.items.length === 0) {
      this.notify('Adicione um produto antes de finalizar a compra.');
      return;
    }

    this.showAddressForm = true;
    // Wait for the form to be rendered
    setTimeout(() => this.goTo('entrega'));
  }

  confirmPurchase(): void {
    if (this.isLoading || this.items.length === 0) return;

    if (this.lookingUp) {
      this.notify('Aguarde: estamos buscando o endereço.');
      return;
    }

    this.state = this.state.trim().toUpperCase();
    if (!this.city.trim()) {
      this.notify(this.typeAddress ? 'Informe a cidade.' : 'Informe um CEP válido.');
      return;
    }
    if (!STATES.includes(this.state)) {
      this.notify('Informe a sigla do estado, como SP.');
      return;
    }
    if (!this.address.trim()) {
      this.notify('Informe a rua.');
      return;
    }
  
    if (!this.number || this.number.trim() === '') {
      this.notify('Informe o número do endereço.');
      return;
    }
  
    const total = this.formatMoney(this.getTotalAmount());

    // The cart lives in the API: clearing only the screen would bring the products back
    this.isLoading = true;
    const cart = this.items;
    forkJoin(
      cart.map((item) =>
        this.supermarket.deleteItem(item.id!).pipe(
          map(() => true),
          catchError((err) => {
            console.error('Failed to remove item from cart', item.id, err);
            return of(false);
          })
        )
      )
    ).subscribe((results) => {
      this.cancelEdit();
      if (results.includes(false)) {
        this.restoreItems(cart.filter((_, i) => results[i]));
        return;
      }
      this.orders.save(cart, this.city, this.state).subscribe({
        next: (code) => {
          this.loadItems();
          this.resetForm();
          this.resetAddress();
          this.goTo('carrinho');
          const done = code ? `Pedido ${code} salvo!` : 'Compra finalizada!';
          this.notify(`${done} Total: R$ ${total}`, true);
        },
        error: (err) => {
          console.error('Failed to save order', err);
          this.restoreItems(cart);
        },
      });
    });
  }

  /** Puts back what a failed checkout already removed: the API has no atomic way to empty the cart. */
  private restoreItems(removed: VmItem[]): void {
    forkJoin(
      removed.map(({ name, amount, quantity }) =>
        this.supermarket.addItem({ name, amount, quantity }).pipe(
          map(() => ''),
          catchError((err) => {
            console.error('Failed to restore item to cart', name, err);
            return of(name);
          })
        )
      )
    ).pipe(defaultIfEmpty([])).subscribe((names) => {
      const lost = names.filter(Boolean);
      this.loadItems();
      this.notify(
        lost.length
          ? `Não foi possível concluir a compra. Adicione de novo: ${lost.join(', ')}.`
          : 'Não foi possível concluir a compra. Tente de novo.'
      );
    });
  }

  private resetAddress(): void {
    this.showAddressForm = false;
    this.cep = '';
    this.number = '';
    this.complement = '';
    this.clearFetchedAddress();
  }

  clearFetchedAddress(): void {
    this.address = '';
    this.neighborhood = '';
    this.city = '';
    this.state = '';
    this.addressFound = false;
    this.streetMissing = false;
    this.neighborhoodMissing = false;
    this.typeAddress = false;
    this.lookingUp = '';
  }

  /** ---------- PAGE ---------- */
  goTo(id: string): void {
    const behavior = this.motion.on() ? 'smooth' : 'auto';
    if (id === 'topo') {
      // The hero is sticky, so it always counts as in view
      scrollTo({ top: 0, behavior });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior });
  }

  private notify(text: string, success = false): void {
    this.toasts = [{ text, success }];
  }

  /** ---------- FORM HELPERS ---------- */
  resetForm(): void {
    this.name = '';
    this.price = null;
    this.priceString = '';
    this.quantity = 1;
  }

  trackById(index: number, item: VmItem): number {
    return item.id ?? index;
  }

  getSubtotal(item: VmItem): number {
    return (item.amount ?? 0) * (item.quantity ?? 0);
  }

  getTotalAmount(): number {
    return this.items.reduce((sum, p) => sum + this.getSubtotal(p), 0);
  }

  private validateForm(name: string, price: number | null, qty: number | null): string[] {
    const errors: string[] = [];
    if (!name) errors.push('Informe o nome do produto.');
    if (price == null || !Number.isFinite(price) || price <= 0) {
      errors.push('Informe um preço maior que zero.');
    }
    if (qty == null || !Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
      errors.push('Informe uma quantidade inteira maior que zero.');
    }
    return errors;
  }

  private buildPayload(
    name: string,
    price: number | null,
    qty: number | null,
    ignoreId?: number
  ): VmItem | null {
    const nameOriginal = (name ?? '').trim();

    const errors = this.validateForm(nameOriginal, price, qty);
    if (errors.length) {
      this.notify(errors[0]);
      return null;
    }

    const currentName = normalizeName(nameOriginal);

    const isDuplicate = this.items.some(
      (item) => normalizeName(item.name ?? '') === currentName && (ignoreId === undefined || item.id !== ignoreId)
    );

    if (isDuplicate) {
      this.notify('Esse produto já está no carrinho.');
      return null;
    }

    const formattedName = nameOriginal.charAt(0).toUpperCase() + nameOriginal.slice(1);

    return {
      name: formattedName,
      amount: price!,
      quantity: qty!,
    };
  }

  private fail(message: string, err?: unknown): void {
    this.isLoading = false;
    this.picked = [];
    console.error(message, err);
    this.notify(message);
  }

  /** ---------- FETCH ADDRESS BY CEP ---------- */
  /** Formats the CEP and looks it up on the 8th digit, without waiting for the field to lose focus. */
  typeCep(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 8);
    // Formatting while editing the middle would throw the cursor to the end
    if (input.selectionStart === input.value.length) {
      input.value = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    }
    this.cep = input.value;
    this.clearFetchedAddress();
    if (digits.length === 8) this.fetchAddressByCep();
  }

  async fetchAddressByCep(): Promise<void> {
    const cepClean = this.cep.replace(/\D/g, ''); // Remove non-digit characters
    if (!cepClean || this.addressFound || this.typeAddress || this.lookingUp === cepClean) return;

    if (cepClean.length !== 8) {
      this.notify('O CEP precisa ter 8 dígitos.');
      return;
    }

    // The user may type another CEP while this request is in flight
    const isStale = () => this.cep.replace(/\D/g, '') !== cepClean;

    this.lookingUp = cepClean;
    try {
      const data: any = await lastValueFrom(
        // ViaCEP sometimes drops the connection, so one failure is not enough to give up
        this.http.get(`https://viacep.com.br/ws/${cepClean}/json/`).pipe(timeout(6000), retry(1))
      );
      if (isStale()) return;
      this.lookingUp = '';

      if (data?.erro) {
        this.notify('CEP não encontrado. Confira os números.');
        return;
      }

      // Auto-fill address fields
      this.toasts = [];
      this.address = data.logradouro || '';
      this.neighborhood = data.bairro || '';
      this.city = data.localidade || '';
      this.state = data.uf || '';
      this.addressFound = true;
      // City-wide CEPs have no street or neighborhood: let the user type them
      this.streetMissing = !this.address;
      this.neighborhoodMissing = !this.neighborhood;
      // Still on the CEP field: go straight to what is left to fill in
      if (document.activeElement?.id === 'cep' && this.address) {
        setTimeout(() => document.getElementById('numero')?.focus());
      }
    } catch (error) {
      if (isStale()) return;
      console.error('Error fetching address:', error);
      this.lookingUp = '';
      this.typeAddress = true;
      this.notify('A busca de CEP está fora do ar. Digite o endereço.');
    }
  }
}
