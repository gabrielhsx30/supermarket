import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Supermarket } from './services/supermarket';
import { VmItem } from './models/vm-item.model';
import { VmResult } from './models/vm-result.model';
import { HttpClient } from '@angular/common/http';
import { catchError, forkJoin, lastValueFrom, map, of } from 'rxjs';


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class App implements OnInit {
  name = '';
  price: number | null = 0;
  priceString = '';
  quantity: number | null = 1;
  items: VmItem[] = [];
  /** Copy of the row being edited, so the list only changes after saving. */
  draft: VmItem | null = null;
  isLoading = false;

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
      error: (err) => this.fail('Failed to load items. Please try again later.', err),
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
      error: (err) => this.fail('Failed to add the product. Please try again.', err),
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
      error: (err) => this.fail('Failed to save changes.', err),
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
      error: (err) => this.fail('Failed to delete the product. Please try again.', err),
    });
  }

  /** ---------- CHECKOUT ---------- */
  finishPurchase(): void {
    if (this.items.length === 0) {
      alert('There are no products to finish the purchase.');
      return;
    }

    this.showAddressForm = true;
  }

  confirmPurchase(): void {
    if (this.isLoading || this.items.length === 0) return;

    // Validate if required fields are filled
    if (!this.cep || !this.address || !this.city || !this.state) {
      alert('Please enter a valid ZIP code (CEP) and wait for the address to load.');
      return;
    }
  
    if (!this.number || this.number.trim() === '') {
      alert('Please enter your house number.');
      return;
    }
  
    if (!this.complement || this.complement.trim() === '') {
      alert('Please enter a complement (e.g., apartment, floor).');
      return;
    }
  
    const total = this.formatMoney(this.getTotalAmount());

    // The cart lives in the API: clearing only the screen would bring the products back
    this.isLoading = true;
    forkJoin(
      this.items.map((item) =>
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
      this.loadItems();
      if (results.includes(false)) {
        alert('Failed to complete the purchase. Please try again.');
        return;
      }
      this.resetForm();
      this.resetAddress();
      alert(`Purchase completed successfully!\nTotal: R$ ${total}\nThank you for your order.`);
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
    if (!name) errors.push('Please provide a product name.');
    if (price == null || !Number.isFinite(price) || price <= 0) {
      errors.push('Please provide a valid price (greater than zero).');
    }
    if (qty == null || !Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
      errors.push('Please provide a valid quantity (integer greater than zero).');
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
      alert(errors[0]);
      return null;
    }

    // Normalize text for duplicate check (ignoring accents)
    const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const currentName = normalize(nameOriginal);

    const isDuplicate = this.items.some(
      (item) => normalize(item.name ?? '') === currentName && (ignoreId === undefined || item.id !== ignoreId)
    );

    if (isDuplicate) {
      alert('This product has already been added!');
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
    alert(message);
  }

  /** ---------- FETCH ADDRESS BY CEP ---------- */
  async fetchAddressByCep(): Promise<void> {
    const cepClean = this.cep.replace(/\D/g, ''); // Remove non-digit characters
    if (!cepClean || this.addressFound) return;

    if (cepClean.length !== 8) {
      alert('Please enter a valid 8-digit ZIP code.');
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
        alert('Invalid ZIP code. Please check and try again.');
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
      alert('Error fetching address. Please try again.');
    }
  }
}
