import { provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { App } from '../app/app';
import { ORDERS_URL } from '../app/services/orders';
import { fakeApi } from './fake-api';

/** Set in angular.json: only the build published on Netlify has the orders function. */
declare const DEMO_ORDERS_URL: string;

bootstrapApplication(App, {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([fakeApi])),
    { provide: ORDERS_URL, useValue: DEMO_ORDERS_URL },
  ],
}).catch((err) => console.error(err));
