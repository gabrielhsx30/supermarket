import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/** Gives the element a short "bump" whenever the bound value changes. */
@Directive({ selector: '[appBump]' })
export class Bump {
  readonly value = input.required<unknown>({ alias: 'appBump' });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      this.value();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      el.animate({ scale: [1, 1.14, 1] }, { duration: 450, easing: 'ease-out' });
    });
  }
}
