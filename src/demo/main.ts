import { provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { App } from '../app/app';
import { fakeApi } from './fake-api';

/** Hosted previews run in a sandboxed frame that ignores alert(), so show messages in the page. */
window.alert = (message?: unknown) => {
  document.querySelector('#demo-message')?.remove();
  const box = document.createElement('div');
  box.id = 'demo-message';
  box.setAttribute('role', 'alert');
  box.className = 'alert alert-dark shadow position-fixed top-0 start-50 translate-middle-x mt-3';
  box.style.cssText = 'z-index: 2000; white-space: pre-line; width: min(90vw, 420px)';
  box.textContent = String(message ?? '');
  document.body.append(box);
  setTimeout(() => box.remove(), 6000);
};

bootstrapApplication(App, {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(withInterceptors([fakeApi])),
  ],
}).catch((err) => console.error(err));
