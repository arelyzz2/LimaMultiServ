import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, TimeoutError, throwError, timeout } from 'rxjs';
import { environment } from '../environments/environment';
import { MensajeChat, Producto, Resena, UsuarioSesion } from './models/domain.model';

interface OwnerLoginResponse {
  email: string;
  nombre: string;
  telefono?: string;
  foto?: string;
}

interface SpringProducto {
  id: number;
  nombre: string;
  categoria: string;
  descripcion: string | null;
  precioBase: number;
  imagenUrl: string | null;
  destacado?: boolean;
}

@Injectable({ providedIn: 'root' })
export class FlaskApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  get<T>(path: string, params?: HttpParams): Observable<T> {
    return this.http.get<T>(this.url(path), {
      params,
      withCredentials: true,
    }).pipe(timeout(10000));
  }

  getHomeCategories(): Observable<{ categorias: [string, string][] }> {
    return this.get<SpringProducto[]>('/productos').pipe(
      map((products) => {
        const categories = new Map<string, string>();
        for (const product of products) {
          if (!categories.has(product.categoria)) {
            categories.set(product.categoria, product.imagenUrl ?? '');
          }
        }
        return { categorias: Array.from(categories.entries()) };
      }),
    );
  }

  getCatalog(): Observable<{ categorias: string[]; productos: Producto[] }> {
    return this.get<SpringProducto[]>('/productos').pipe(
      map((products) => ({
        categorias: [...new Set(products.map((product) => product.categoria))],
        productos: products.map((product) => ({
          id: product.id,
          nombre: product.nombre,
          categoria: product.categoria,
          descripcion: product.descripcion ?? '',
          precio: product.precioBase,
          imagen: '',
          imagenUrl: product.imagenUrl ?? '',
          destacado: product.destacado ?? false,
        })),
      })),
    );
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.url(path), body, {
      withCredentials: true,
    }).pipe(timeout(10000));
  }

  getSession(): Observable<{ user: UsuarioSesion | null }> {
    return this.get('/auth/session');
  }

  login(credentials: { correo: string; clave: string }): Observable<UsuarioSesion> {
    const request = { email: credentials.correo, password: credentials.clave };
    return this.post<UsuarioSesion>('/auth/login', request).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return this.post<OwnerLoginResponse>('/auth/owner/login', request).pipe(
            map((owner) => ({
              correo: owner.email,
              nombre: owner.nombre,
              rol: 'ADMIN' as const,
              dueno: true,
              telefono: owner.telefono ?? '',
              foto: owner.foto ?? '',
            })),
          );
        }
        return throwError(() => error);
      }),
    );
  }

  register(account: { nombre: string; correo: string; clave: string }): Observable<{ message: string }> {
    return this.post('/auth/register', {
      nombre: account.nombre,
      email: account.correo,
      password: account.clave,
    });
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

  getResenas(): Observable<Resena[]> {
    return this.get<Resena[]>('/resenas');
  }

  createResena(resena: Omit<Resena, 'id' | 'creado_en'>): Observable<Resena> {
    return this.post<Resena>('/resenas', resena);
  }

  private url(path: string): string {
    return `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof TimeoutError) {
    return 'El servidor tardó demasiado en responder. Inténtalo nuevamente.';
  }
  if (error instanceof HttpErrorResponse) {
    const message = error.error?.error;
    return typeof message === 'string' && message.trim() ? message : fallback;
  }
  return fallback;
}
