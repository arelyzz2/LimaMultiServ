import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map, tap } from 'rxjs';
import { FlaskApi } from '../api/flask-api.service';
import { UsuarioSesion } from '../api/models/domain.model';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(FlaskApi);
  private readonly sessionSubject = new BehaviorSubject<UsuarioSesion | null>(null);
  readonly session$ = this.sessionSubject.asObservable();
  private restored = false;

  get currentUser(): UsuarioSesion | null {
    return this.sessionSubject.value;
  }

  setSession(user: UsuarioSesion): void {
    this.sessionSubject.next(user);
    this.restored = true;
  }

  clearSession(): void {
    this.sessionSubject.next(null);
    this.restored = true;
  }

  restore(): Observable<UsuarioSesion | null> {
    if (this.restored) {
      return this.session$;
    }

    return this.api.getSession().pipe(
      map((response) => response.user),
      tap((user) => {
        this.sessionSubject.next(user);
        this.restored = true;
      }),
    );
  }
}
