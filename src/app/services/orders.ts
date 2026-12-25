import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, map, of } from 'rxjs';

import { VmItem } from '../models/vm-item.model';

/** Where finished orders are saved. Empty means this build does not save them. */
export const ORDERS_URL = new InjectionToken<string>('ORDERS_URL', { factory: () => '' });

@Injectable({ providedIn: 'root' })
export class Orders {
  private readonly http = inject(HttpClient);
  private readonly url = inject(ORDERS_URL);

  readonly enabled = this.url !== '';

  /** Emits the order code, or '' when orders are not saved. Street and number are never sent. */
  save(items: VmItem[], city: string, state: string): Observable<string> {
    if (!this.enabled) return of('');
    const body = {
      items: items.map(({ name, amount, quantity }) => ({ name, amount, quantity })),
      city,
      state,
    };
    return this.http.post<{ code: string }>(this.url, body).pipe(map(({ code }) => code));
  }
}
