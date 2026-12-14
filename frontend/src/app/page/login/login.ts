import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FlaskApi } from '../../api/flask-api.service';
import { SessionService } from '../../observable/session.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly api = inject(FlaskApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  correo = '';
  clave = '';
  errorMessage = '';

  submit(): void {
    this.errorMessage = '';
    this.api.login({ correo: this.correo, clave: this.clave }).subscribe({
      next: (user) => {
        this.session.setSession(user);
        void this.router.navigateByUrl(user.dueno ? '/admin' : '/cuenta');
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo iniciar sesión. Inténtalo nuevamente.';
      },
    });
  }
}
