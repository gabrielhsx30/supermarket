import { TestBed } from '@angular/core/testing';

import { provideHttpClient } from '@angular/common/http';
import { Supermarket } from './supermarket';

describe('Supermarket', () => {
  let service: Supermarket;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    service = TestBed.inject(Supermarket);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
