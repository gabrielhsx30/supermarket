import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { VmItem } from '../models/vm-item.model';
import { VmResult } from '../models/vm-result.model';

@Injectable({ providedIn: 'root' })
export class Supermarket {
  private readonly apiUrl = 'https://localhost:7256';
  private readonly baseUrl = `${this.apiUrl}/api/Supermarket`;

  constructor(private http: HttpClient) {}

  // Lista
  getItems(): Observable<VmResult> {
    return this.http.get<VmResult>(`${this.baseUrl}/GetItems`);
  }

  // Detalhe (se seu backend retorna o item direto)
  getItemById(id: number): Observable<VmItem> {
    return this.http.get<VmItem>(`${this.baseUrl}/GetItemById/${id}`);
  }

  // Cria
  addItem(item: VmItem): Observable<VmResult> {
    return this.http.post<VmResult>(`${this.baseUrl}/AddItem`, item);
  }

  // Atualiza (corpo com o item incluindo id)
  updateItem(item: VmItem & { id: number }): Observable<VmResult> {
    return this.http.put<VmResult>(`${this.baseUrl}/UpdateItem`, item);
    // Se seu backend espera o id na URL, use:
    // return this.http.put<VmResult>(`${this.baseUrl}/UpdateItem/${item.id}`, item);
  }

  // Exclui
  deleteItem(id: number): Observable<VmResult> {
    return this.http.delete<VmResult>(`${this.baseUrl}/DeleteItem?idItem=${id}`);
  }
  
  
    // Se sua API usa query string, troque pela linha abaixo:
    // return this.http.delete<VmResult>(`${this.baseUrl}/DeleteItem?idItem=${id}`);
  
}