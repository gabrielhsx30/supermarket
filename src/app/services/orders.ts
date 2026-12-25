import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';

import { VmItem } from '../models/vm-item.model';

/** Where finished orders are saved. Empty means this build does not save them. */
export const ORDERS_URL = new InjectionToken<string>('ORDERS_URL', { factory: () => '' });

@Injectable({ providedIn: 'root' })
export class Orders {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ORDERS_URL);

  readonly enabled = this.url !== '';

  /** Order whose answer has not arrived: trying the same one again must reuse its id. */
  private pending = { content: '', id: '' };

  /** Emits the order code, or '' when orders are not saved. Street and number are never sent. */
  save(items: VmItem[], city: string, state: string): Observable<string> {
    if (!this.enabled) return of('');
    const body = {
      // Sorted because a failed checkout may put the products back in another order
      items: items
        .map(({ name, amount, quantity }) => ({ name, amount, quantity }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      city,
      state,
    };
    const content = JSON.stringify(body);
    if (content !== this.pending.content) this.pending = { content, id: crypto.randomUUID() };

    return this.http.post<{ code: string }>(this.url, { id: this.pending.id, ...body }).pipe(
      tap(() => (this.pending = { content: '', id: '' })),
      map(({ code }) => code)
    );
  }
}
