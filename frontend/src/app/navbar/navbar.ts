import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SessionService } from '../observable/session.service';

@Component({
  imports: [AsyncPipe, RouterLink, RouterLinkActive],
  selector: 'app-navbar',
  styleUrl: './navbar.css',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly router = inject(Router);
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
    this.session.logout().subscribe({
      next: () => {
        void this.router.navigateByUrl('/inicio');
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cerrar la sesión.';
      },
    });
  }
}
