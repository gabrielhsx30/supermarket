import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** Fades the element in the first time it enters the viewport (styles in styles.css). */
@Directive({ selector: '[appReveal]', host: { class: 'reveal' } })
export class Reveal implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      this.el.classList.add('in');
      this.observer.disconnect();
    },
    { threshold: 0.15 },
  );

  ngOnInit(): void {
    this.observer.observe(this.el);
  }

  ngOnDestroy(): void {
    this.observer.disconnect();
  }
}
