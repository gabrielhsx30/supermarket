import { Component, output } from '@angular/core';

/** Endless strip of common products. Picking one starts a new cart entry. */
@Component({
  selector: 'app-marquee',
  template: `
    <div class="track">
      <!-- The second copy only makes the loop seamless, so it is hidden from assistive tech -->
      @for (copy of [0, 1]; track copy) {
        <ul [attr.aria-hidden]="copy ? true : null" [attr.aria-label]="copy ? null : 'Sugestões de produtos'">
          @for (name of names; track name) {
            <li>
              <button type="button" [tabIndex]="copy ? -1 : 0" (click)="pick.emit(name)">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>{{ name }}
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
  readonly pick = output<string>();
  readonly names = [
    'Arroz', 'Feijão', 'Café', 'Leite', 'Pão francês', 'Banana', 'Tomate', 'Queijo minas',
    'Ovos', 'Farinha de mandioca', 'Laranja', 'Couve', 'Macarrão', 'Azeite',
  ];
}
