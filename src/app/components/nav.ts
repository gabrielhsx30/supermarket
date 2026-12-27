import { Component, inject, input, output } from '@angular/core';
import { Bump } from '../motion/bump';
import { Motion } from '../motion/motion';

@Component({
  selector: 'app-nav',
  imports: [Bump],
  template: `
    <nav aria-label="Principal">
      <a class="cart" href="#carrinho" (click)="open($event, 'carrinho')"
        [attr.aria-label]="'Ver carrinho, itens: ' + count()">
        <i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>
        <span class="count" [appBump]="count()">{{ count() }}</span>
      </a>
      <a class="brand" href="#topo" (click)="open($event, 'topo')">Supermarket</a>
      <a href="#produtos" (click)="open($event, 'produtos')">Produtos</a>
      <a href="#projeto" (click)="open($event, 'projeto')">Projeto</a>
      <a href="#contato" (click)="open($event, 'contato')">Contato</a>
      <button type="button" class="motion" [class.off]="!motion.on()" (click)="motion.toggle()"
        [attr.aria-label]="motion.on() ? 'Pausar animações' : 'Ligar animações'">
        <i class="fa-solid" [class.fa-pause]="motion.on()" [class.fa-play]="!motion.on()" aria-hidden="true"></i>
        <span>{{ motion.on() ? 'Pausar animações' : 'Ligar animações' }}</span>
      </button>
    </nav>
  `,
  styleUrl: './nav.css',
})
export class Nav {
  /** Units in the cart. */
  readonly count = input.required<number>();
  readonly go = output<string>();
  readonly motion = inject(Motion);

  open(event: Event, id: string): void {
    event.preventDefault();
    this.go.emit(id);
  }
}
