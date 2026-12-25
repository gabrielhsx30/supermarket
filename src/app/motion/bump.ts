import { Directive, ElementRef, effect, inject, input, untracked } from '@angular/core';
import { Motion } from './motion';

/** Gives the element a short "bump" whenever the bound value changes. */
@Directive({ selector: '[appBump]' })
export class Bump {
  readonly value = input.required<unknown>({ alias: 'appBump' });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const motion = inject(Motion);
    effect(() => {
      this.value();
      if (!untracked(motion.on)) return;
      el.animate({ scale: [1, 1.14, 1] }, { duration: 450, easing: 'ease-out' });
    });
  }
}
