import { Component, input, output } from '@angular/core';
import { ScrollProgress } from '../motion/scroll-progress';

@Component({
  selector: 'app-hero',
  imports: [ScrollProgress],
  template: `
    <header class="hero" appScrollProgress="page">
      <div class="photo"><img src="img/hero.webp" alt="" fetchpriority="high" /></div>

      <div class="copy">
        <p class="brand"><i class="fa-solid fa-cart-shopping" aria-hidden="true"></i> Supermarket</p>
        <h1 aria-label="A feira da semana cabe aqui.">
          @for (line of lines; track line) {
            <span class="line" aria-hidden="true"><span [style.--i]="$index">{{ line }}</span></span>
          }
        </h1>
        <p class="lead">Anote os produtos, acompanhe o total e informe onde entregar.</p>
        <button type="button" class="btn btn-red" (click)="start.emit()">
          Montar carrinho <i class="fa-solid fa-arrow-down" aria-hidden="true"></i>
        </button>
      </div>

      <div class="tag">
        <div class="tag-card">
          <span>No seu carrinho</span>
          <strong>R$ {{ total() }}</strong>
        </div>
      </div>
    </header>
  `,
  styleUrl: './hero.css',
})
export class Hero {
  readonly total = input.required<string>();
  readonly start = output<void>();
  readonly lines = ['A feira', 'da semana', 'cabe aqui.'];
}
