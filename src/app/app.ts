import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Supermarket } from './services/supermarket';
import { VmItem } from './models/vm-item.model';
import { VmResult } from './models/vm-result.model';
import { HttpClient } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';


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
  editingItemId: number | null = null;
  isEditingForm = false;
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
    const s0 = (raw ?? '').trim();
    if (!s0) return null;
    let s = s0.replace(/[^\d.,]/g, '');
    const hasComma = s.includes(',');
    const hasDot = s.includes('.');
    if (hasComma && hasDot) {
      s = s.replace(/\./g, '').replace(/,/g, '.');
    } else if (hasComma) {
      s = s.replace(/,/g, '.');
    }
    const n = Number.parseFloat(s);
    return Number.isFinite(n) ? n : null;
  }

  private formatPriceStringFromNumber(n: number): string {
    return n.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  /** ---------- LOAD ITEMS ---------- */
  loadItems(): void {
    this.isLoading = true;
    const sub = this.supermarket.getItems().subscribe({
      next: (res: VmResult) => {
        this.items = (res?.data ?? []) as VmItem[];
      },
      error: (err) =>
        this.friendlyErrorMessage(
          'Failed to load items. Please try again later.',
          err
        ),
    });
    sub.add(() => (this.isLoading = false));
  }

  /** ---------- ADD PRODUCT ---------- */
  addProduct(): void {
    if (this.isLoading || this.isEditingForm) return;
    this.price = this.parsePriceFromString(this.priceString);
    const payload = this.buildPayload();
    if (!payload) return;

    this.isLoading = true;
    const sub = this.supermarket.addItem(payload).subscribe({
      next: () => this.onSaveSuccess(),
      error: (err) =>
        this.friendlyErrorMessage(
          'Failed to add the product. Please try again.',
          err
        ),
    });
    sub.add(() => (this.isLoading = false));
  }

  /** ---------- EDIT PRODUCT ---------- */
  editProduct(item: VmItem): void {
    this.editingItemId = item.id ?? null;
    this.isEditingForm = true;
    this.name = item.name ?? '';
    this.price = item.amount ?? null;
    this.quantity = item.quantity ?? null;
    this.priceString = item.amount != null ? this.formatPriceStringFromNumber(item.amount) : '';
  }

  saveEdit(item: VmItem): void {
    if (this.isLoading || !this.isEditingForm || !item.id) return;
    const payload = this.buildPayload();
    if (!payload) return;

    this.isLoading = true;
    const sub = this.supermarket.updateItem({ id: item.id, ...payload }).subscribe({
      next: () => {
        this.onSaveSuccess();
        this.editingItemId = null;
        this.isEditingForm = false;
      },
      error: (err) => this.friendlyErrorMessage('Failed to save changes.', err),
    });
    sub.add(() => (this.isLoading = false));
  }

  /** ---------- DELETE PRODUCT ---------- */
  deleteProduct(id: number): void {
    if (this.isLoading) return;
    this.isLoading = true;

    const sub = this.supermarket.deleteItem(id).subscribe({
      next: () => {
        if (this.editingItemId === id) this.resetForm();
        this.loadItems();
      },
      error: (err) =>
        this.friendlyErrorMessage('Failed to delete the product. Please try again.', err),
    });
    sub.add(() => (this.isLoading = false));
  }


  finishPurchase(): void {
    if (this.items.length === 0) {
      alert('There are no products to finish the purchase.');
      return;
    }


    this.showAddressForm = true;
  }


  confirmPurchase(): void {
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
  
    const total = this.getTotalAmount();
    alert(`Purchase completed successfully!\nTotal: R$ ${total.toFixed(2)}\nThank you for your order.`);
  
    // Reset everything
    this.items = [];
    this.resetForm();
    this.showAddressForm = false;
    this.cep = '';
    this.address = '';
    this.neighborhood = '';
    this.city = '';
    this.state = '';
    this.number = '';
    this.complement = '';
  }
  


  /** ---------- FORM HELPERS ---------- */
  resetForm(): void {
    this.editingItemId = null;
    this.isEditingForm = false;
    this.name = '';
    this.price = null;
    this.priceString = '';
    this.quantity = null;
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

  private isEditing(): boolean {
    return !!this.editingItemId && this.editingItemId > 0;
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

  private buildPayload(): VmItem | null {
    const nameOriginal = (this.name ?? '').trim();
    const price = this.price;
    const qty = this.quantity;

    const errors = this.validateForm(nameOriginal, price, qty);
    if (errors.length) {
      alert(errors[0]);
      return null;
    }

    // Normalize text for duplicate check (ignoring accents)
    const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const currentName = normalize(nameOriginal);

    const isDuplicate = this.items.some(
      (item) => normalize(item.name ?? '') === currentName && (!this.isEditing() || item.id !== this.editingItemId)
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

  private onSaveSuccess(): void {
    this.resetForm();
    this.loadItems();
  }

  private friendlyErrorMessage(message: string, err?: unknown): void {
    console.error(message, err);
    alert(message);
  }

  /** ---------- FETCH ADDRESS BY CEP ---------- */
async fetchAddressByCep(): Promise<void> {
  const cepClean = this.cep.replace(/\D/g, ''); // Remove non-digit characters

  if (cepClean.length !== 8) {
    alert('Please enter a valid 8-digit ZIP code.');
    this.address = '';
    this.neighborhood = '';
    this.city = '';
    this.state = '';
    return;
  }

  try {
    const data: any = await lastValueFrom(
      this.http.get(`https://viacep.com.br/ws/${cepClean}/json/`)
    );

    console.log('ViaCEP response:', data); // Debugging

    if (data?.erro) {
      alert('Invalid ZIP code. Please check and try again.');
      this.address = '';
      this.neighborhood = '';
      this.city = '';
      this.state = '';
      return;
    }

    // Auto-fill address fields
    this.address = data.logradouro || '';
    this.neighborhood = data.bairro || '';
    this.city = data.localidade || '';
    this.state = data.uf || '';
  } catch (error) {
    console.error('Error fetching address:', error);
    alert('Error fetching address. Please try again.');
  }
}

}
