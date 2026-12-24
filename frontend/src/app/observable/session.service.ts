import { inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable, finalize, map, of, shareReplay, tap } from 'rxjs';
import { FlaskApi } from '../api/flask-api.service';
import { UsuarioSesion } from '../api/models/domain.model';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(FlaskApi);
  private readonly sessionSubject = new BehaviorSubject<UsuarioSesion | null>(null);
  readonly session$ = this.sessionSubject.asObservable();
  private restored = false;
  private revision = 0;
  private restoreRequest: Observable<UsuarioSesion | null> | null = null;

  get currentUser(): UsuarioSesion | null {
    return this.sessionSubject.value;
  }

  setSession(user: UsuarioSesion): void {
    this.revision += 1;
    this.sessionSubject.next(user);
    this.restored = true;
  }

  clearSession(): void {
    this.revision += 1;
    this.sessionSubject.next(null);
    this.restored = true;
  }

  logout(): Observable<void> {
    return this.api.logout().pipe(
      tap(() => {
        this.clearSession();
      }),
    );
  }

  restore(): Observable<UsuarioSesion | null> {
    if (this.restored) {
      return of(this.currentUser);
    }

    if (!this.restoreRequest) {
      const requestRevision = this.revision;
      this.restoreRequest = this.api.getSession().pipe(
        map((response) => response.user),
        tap((user) => {
          if (requestRevision === this.revision) {
            this.sessionSubject.next(user);
            this.restored = true;
          }
        }),
        finalize(() => {
          this.restoreRequest = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }

    return this.restoreRequest.pipe(map(() => this.currentUser));
  }
}
