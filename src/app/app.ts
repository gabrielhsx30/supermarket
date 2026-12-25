import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Orders } from './services/orders';
import { Supermarket } from './services/supermarket';
import { VmItem } from './models/vm-item.model';
import { VmResult } from './models/vm-result.model';
import { Contact } from './components/contact';
import { Hero } from './components/hero';
import { Marquee } from './components/marquee';
import { Nav } from './components/nav';
import { Project } from './components/project';
import { Story } from './components/story';
import { Bump } from './motion/bump';
import { Motion } from './motion/motion';
import { Reveal } from './motion/reveal';
import { HttpClient } from '@angular/common/http';
import { catchError, defaultIfEmpty, forkJoin, lastValueFrom, map, of } from 'rxjs';


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, Nav, Hero, Marquee, Story, Project, Contact, Reveal, Bump],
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

  formatMoney(n: number): string {
    return (n ?? 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  /** ---------- LOAD ITEMS ---------- */
  loadItems(): void {
    this.isLoading = true;
    this.supermarket.getItems().subscribe({
      next: (res: VmResult) => {
        this.items = (res?.data ?? []) as VmItem[];
        if (this.items.length === 0) this.showAddressForm = false;
        this.isLoading = false;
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

    // Validate if required fields are filled
    if (!this.cep || !this.address || !this.city || !this.state) {
      this.notify('Informe um CEP válido e aguarde o endereço aparecer.');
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

  /** Starts a new entry with a product picked from the marquee. */
  suggest(name: string): void {
    this.name = name;
    this.goTo('carrinho');
    document.getElementById('price')?.focus({ preventScroll: true });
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

    // Normalize text for duplicate check (ignoring accents)
    const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const currentName = normalize(nameOriginal);

    const isDuplicate = this.items.some(
      (item) => normalize(item.name ?? '') === currentName && (ignoreId === undefined || item.id !== ignoreId)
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
    console.error(message, err);
    this.notify(message);
  }

  /** ---------- FETCH ADDRESS BY CEP ---------- */
  async fetchAddressByCep(): Promise<void> {
    const cepClean = this.cep.replace(/\D/g, ''); // Remove non-digit characters
    if (!cepClean || this.addressFound) return;

    if (cepClean.length !== 8) {
      this.notify('O CEP precisa ter 8 dígitos.');
      return;
    }

    // The user may type another CEP while this request is in flight
    const isStale = () => this.cep.replace(/\D/g, '') !== cepClean;

    try {
      const data: any = await lastValueFrom(
        this.http.get(`https://viacep.com.br/ws/${cepClean}/json/`)
      );
      if (isStale()) return;

      if (data?.erro) {
        this.notify('CEP não encontrado. Confira os números.');
        return;
      }

      // Auto-fill address fields
      this.address = data.logradouro || '';
      this.neighborhood = data.bairro || '';
      this.city = data.localidade || '';
      this.state = data.uf || '';
      this.addressFound = true;
      // City-wide CEPs have no street or neighborhood: let the user type them
      this.streetMissing = !this.address;
      this.neighborhoodMissing = !this.neighborhood;
    } catch (error) {
      if (isStale()) return;
      console.error('Error fetching address:', error);
      this.notify('Não foi possível buscar o endereço. Tente de novo.');
    }
  }
}
