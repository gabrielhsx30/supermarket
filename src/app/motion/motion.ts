import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';

const KEY = 'supermarket.animations';

/**
 * Whether the page animates. Follows the system setting until the visitor picks one.
 * The styles react to the `calm` class on the root element.
 */
@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly document = inject(DOCUMENT);
  readonly on = signal(this.initial());

  constructor() {
    this.apply();
    effect(() => this.apply());
  }

  toggle(): void {
    this.on.update((on) => !on);
    try {
      localStorage.setItem(KEY, this.on() ? 'on' : 'off');
    } catch {
      // Storage can be blocked (private mode, embedded page): the choice lasts for this visit
    }
  }

  private apply(): void {
    this.document.documentElement.classList.toggle('calm', !this.on());
  }

  private initial(): boolean {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) return saved === 'on';
    } catch {
      // Same as above: fall back to the system setting
    }
    return !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}
