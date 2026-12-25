import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject, input } from '@angular/core';

/**
 * Exposes scroll progress to CSS as `--p` (0 to 1).
 * - `page`: progress through the first screen of the page.
 * - `pin`: progress through a tall section that holds a sticky child.
 */
@Directive({ selector: '[appScrollProgress]' })
export class ScrollProgress implements OnInit, OnDestroy {
  readonly mode = input.required<'page' | 'pin'>({ alias: 'appScrollProgress' });

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private frame = 0;

  private readonly schedule = () => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  };

  ngOnInit(): void {
    // Outside Angular: scrolling must not trigger change detection
    this.zone.runOutsideAngular(() => {
      addEventListener('scroll', this.schedule, { passive: true });
      addEventListener('resize', this.schedule);
      this.schedule();
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    removeEventListener('scroll', this.schedule);
    removeEventListener('resize', this.schedule);
  }

  private update(): void {
    const raw =
      this.mode() === 'page'
        ? scrollY / innerHeight
        : -this.el.getBoundingClientRect().top / (this.el.offsetHeight - innerHeight);
    const p = Math.min(1, Math.max(0, Number.isFinite(raw) ? raw : 0));
    this.el.style.setProperty('--p', p.toFixed(4));
  }
}
