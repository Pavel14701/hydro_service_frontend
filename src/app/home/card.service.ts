import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Card {
  title: string;
  text: string;
  image: string;
}

@Injectable({ providedIn: 'root' })
export class CardService {
  constructor(private http: HttpClient) {}

  getCards(): Observable<Card[]> {
    return this.http.get<Card[]>('/api/cards'); // эндпоинт бэка
  }
}
