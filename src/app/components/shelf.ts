import { Component, computed, input, output, signal } from '@angular/core';

import { CATALOG, Product, formatMoney, normalizeName } from '../catalog';
import { VmItem } from '../models/vm-item.model';

const FIRST = 12;

/** Products with their prices. Each tap puts one more in the cart. */
@Component({
  selector: 'app-shelf',
  template: `
    <label>Buscar produto
      <input type="search" placeholder="Ex.: arroz" maxlength="40" autocomplete="off" enterkeyhint="search"
        [value]="query()" (input)="query.set($any($event.target).value)" />
    </label>
    <ul>
      @for (product of shown(); track product.name) {
        <li>
          <button type="button" (click)="pick.emit(product)">
            <span class="name">{{ product.name }}</span>
            <span class="price">R$ {{ formatMoney(product.price) }}</span>
            <span class="add">
              <i class="fa-solid fa-plus" aria-hidden="true"></i> Adicionar
            </span>
            @if (inCart(product); as quantity) {
              <span class="count">{{ quantity }} no carrinho</span>
            }
          </button>
        </li>
      }
    </ul>
    <p role="status">
      @if (shown().length === 0) {
        Nenhum produto encontrado para “{{ query().trim() }}”. Tente outro nome.
      }
    </p>
    @if (!open() && !query().trim()) {
      <button type="button" class="more" (click)="open.set(true)">
        Ver mais {{ catalog.length - first }} produtos
      </button>
    }
  `,
  styleUrl: './shelf.css',
})
export class Shelf {
  readonly items = input.required<VmItem[]>();
  readonly pick = output<Product>();
  readonly open = signal(false);
  readonly query = signal('');
  readonly catalog = CATALOG;
  readonly first = FIRST;
  readonly formatMoney = formatMoney;

  /** Every typed word has to appear in the name. Without a search, the first products or all of them. */
  readonly shown = computed(() => {
    const words = normalizeName(this.query()).split(/\s+/).filter(Boolean);
    if (words.length === 0) return this.open() ? CATALOG : CATALOG.slice(0, FIRST);
    return CATALOG.filter(({ name }) => words.every((word) => normalizeName(name).includes(word)));
  });

  inCart(product: Product): number {
    const name = normalizeName(product.name);
    return this.items().find((item) => normalizeName(item.name ?? '') === name)?.quantity ?? 0;
  }
}
