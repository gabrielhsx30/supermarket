import { Component, output } from '@angular/core';

import { CATALOG, Product, formatMoney } from '../catalog';

/** Endless strip of products. Picking one puts it in the cart. */
@Component({
  selector: 'app-marquee',
  template: `
    <div class="track">
      <!-- The second copy only makes the loop seamless, so it is hidden from assistive tech -->
      @for (copy of [0, 1]; track copy) {
        <ul [attr.aria-hidden]="copy ? true : null" [attr.aria-label]="copy ? null : 'Sugestões de produtos'">
          @for (product of catalog; track product.name) {
            <li>
              <button type="button" [tabIndex]="copy ? -1 : 0" (click)="pick.emit(product)">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>{{ product.name }} <small>R$ {{ formatMoney(product.price) }}</small>
              </button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styleUrl: './marquee.css',
})
export class Marquee {
  readonly pick = output<Product>();
  readonly catalog = CATALOG;
  readonly formatMoney = formatMoney;
}
