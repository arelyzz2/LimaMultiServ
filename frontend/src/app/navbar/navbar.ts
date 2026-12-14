import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { FlaskApi } from '../api/flask-api.service';
import { SessionService } from '../observable/session.service';

@Component({
  imports: [AsyncPipe, RouterLink, RouterLinkActive],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly api = inject(FlaskApi);
  protected readonly session = inject(SessionService);
  protected readonly user$ = this.session.session$;
  protected errorMessage = '';

  constructor() {
    this.session.restore().subscribe({
      error: (error: HttpErrorResponse) => {
        this.errorMessage =
          error.error?.error ?? 'No se pudo consultar la sesión. Inténtalo nuevamente.';
      },
    });
  }

  logout(): void {
    this.errorMessage = '';
    this.api.logout().subscribe({
      next: () => this.session.clearSession(),
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cerrar la sesión.';
      },
    });
  }
}
