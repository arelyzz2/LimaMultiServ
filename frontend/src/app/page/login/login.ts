import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage, FlaskApi } from '../../api/flask-api.service';
import { SessionService } from '../../observable/session.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  correo = '';
  clave = '';
  errorMessage = '';
  registrationMessage = '';
  serverInvalidFields = { correo: false, clave: false };

  ngOnInit(): void {
    const queryParams = this.route.snapshot.queryParamMap;
    if (queryParams.get('registrado') === 'true') {
      this.registrationMessage = 'Registro correcto. Ahora inicia sesión para entrar a tu panel.';
      this.correo = queryParams.get('correo') ?? '';
    }
  }

  submit(form: NgForm): void {
    this.errorMessage = '';
    this.serverInvalidFields = { correo: false, clave: false };
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.errorMessage = 'Ingresa un correo válido y tu contraseña.';
      return;
    }

    this.api.login({ correo: this.correo, clave: this.clave }).subscribe({
      next: (user) => {
        this.session.setSession(user);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const rolePrefix = user.rol === 'ADMIN' ? '/admin' : '/cuenta';
        const destination =
          returnUrl?.startsWith(`${rolePrefix}/`) || returnUrl === rolePrefix
            ? returnUrl
            : rolePrefix;
        void this.router.navigateByUrl(destination);
        this.changeDetector.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.serverInvalidFields = { correo: true, clave: true };
          this.errorMessage =
            'No encontramos una cuenta válida con esos datos. Verifica tu correo y contraseña o regístrate.';
        } else {
          this.errorMessage = apiErrorMessage(error, 'No se pudo iniciar sesión. Inténtalo nuevamente.');
        }
        this.changeDetector.markForCheck();
      },
    });
  }

  clearServerError(field: 'correo' | 'clave'): void {
    this.serverInvalidFields[field] = false;
    this.errorMessage = '';
  }
}
