import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';
import { MensajeChat, UsuarioSesion } from './models/domain.model';

@Injectable({ providedIn: 'root' })
export class FlaskApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  get<T>(path: string, params?: HttpParams): Observable<T> {
    return this.http.get<T>(this.url(path), {
      params,
      withCredentials: true,
    });
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.url(path), body, {
      withCredentials: true,
    });
  }

  getSession(): Observable<{ user: UsuarioSesion | null }> {
    return this.get('/auth/session');
  }

  login(credentials: { correo: string; clave: string }): Observable<UsuarioSesion> {
    return this.post('/auth/login', credentials);
  }

  register(account: { nombre: string; correo: string; clave: string }): Observable<void> {
    return this.post('/auth/register', account);
  }

  logout(): Observable<void> {
    return this.post('/auth/logout', {});
  }

  getCustomerMessages(afterId = 0): Observable<MensajeChat[]> {
    const params = new HttpParams().set('desde', afterId);
    return this.get('/cuenta/chat/mensajes', params);
  }

  sendCustomerMessage(message: string): Observable<MensajeChat> {
    return this.post('/cuenta/chat/mensajes', { mensaje: message });
  }

  getOwnerConversationMessages(email: string, afterId = 0): Observable<MensajeChat[]> {
    const params = new HttpParams().set('desde', afterId);
    return this.get(`/admin/conversacion/${encodeURIComponent(email)}/mensajes`, params);
  }

  private url(path: string): string {
    return `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }
}
