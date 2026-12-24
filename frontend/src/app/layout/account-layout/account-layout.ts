import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../observable/session.service';

@Component({
  imports: [AsyncPipe, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-account-layout',
  styleUrl: './account-layout.css',
  templateUrl: './account-layout.html',
})
export class AccountLayout {
  private readonly router = inject(Router);
  protected readonly session = inject(SessionService);
  protected readonly user$ = this.session.session$;
  protected errorMessage = '';

  logout(): void {
    this.errorMessage = '';
    this.session.logout().subscribe({
      next: () => void this.router.navigateByUrl('/inicio'),
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cerrar la sesión.';
      },
    });
  }
}
