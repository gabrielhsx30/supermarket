import { Component, inject, output } from '@angular/core';
import { Motion } from '../motion/motion';

@Component({
  selector: 'app-nav',
  template: `
    <nav aria-label="Principal">
      <a class="brand" href="#topo" (click)="open($event, 'topo')">
        <i class="fa-solid fa-cart-shopping" aria-hidden="true"></i> Supermarket
      </a>
      <a href="#carrinho" (click)="open($event, 'carrinho')">Carrinho</a>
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
  readonly go = output<string>();
  readonly motion = inject(Motion);

  open(event: Event, id: string): void {
    event.preventDefault();
    this.go.emit(id);
  }
}
