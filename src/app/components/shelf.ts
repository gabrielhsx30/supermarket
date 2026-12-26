import { Component, input, output, signal } from '@angular/core';

import { CATALOG, Product, formatMoney, normalizeName } from '../catalog';
import { VmItem } from '../models/vm-item.model';

const FIRST = 12;

/** Products with their prices. Each tap puts one more in the cart. */
@Component({
  selector: 'app-shelf',
  template: `
    <ul>
      @for (product of open() ? catalog : catalog.slice(0, first); track product.name) {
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
    @if (!open()) {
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
  readonly catalog = CATALOG;
  readonly first = FIRST;
  readonly formatMoney = formatMoney;

  inCart(product: Product): number {
    const name = normalizeName(product.name);
    return this.items().find((item) => normalizeName(item.name ?? '') === name)?.quantity ?? 0;
  }
}
