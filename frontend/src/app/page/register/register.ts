import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage, FlaskApi } from '../../api/flask-api.service';

type RegistrationField = 'nombre' | 'correo' | 'clave';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-register',
  styleUrl: './register.css',
  templateUrl: './register.html',
})
export class Register {
  private readonly api = inject(FlaskApi);
  private readonly router = inject(Router);
  nombre = '';
  correo = '';
  clave = '';
  message = '';
  errorMessage = '';
  serverInvalidFields: Record<RegistrationField, boolean> = {
    nombre: false,
    correo: false,
    clave: false,
  };

  submit(form: NgForm): void {
    this.message = '';
    this.errorMessage = '';
    this.serverInvalidFields = { nombre: false, correo: false, clave: false };
    if (form.invalid) {
      form.control.markAllAsTouched();
      this.errorMessage = 'Revisa los campos marcados en rojo.';
      return;
    }

    this.api
      .register({
        nombre: this.nombre.trim(),
        correo: this.correo.trim(),
        clave: this.clave,
      })
      .subscribe({
      next: () => {
        void this.router.navigate(['/login'], {
          queryParams: { registrado: 'true', correo: this.correo.trim() },
        });
      },
      error: (error: HttpErrorResponse) => {
        const serverMessage = error.error?.error;
        if (error.status === 409 || /correo|email/i.test(String(serverMessage ?? ''))) {
          this.serverInvalidFields.correo = true;
          this.errorMessage = 'Este correo ya tiene una cuenta. Inicia sesión o usa otro correo.';
          return;
        }

        const fieldName = String(serverMessage ?? '').split(':', 1)[0].trim().toLowerCase();
        if (fieldName === 'nombre') this.serverInvalidFields.nombre = true;
        if (fieldName === 'email' || fieldName === 'correo') this.serverInvalidFields.correo = true;
        if (fieldName === 'password' || fieldName === 'clave') this.serverInvalidFields.clave = true;
        this.errorMessage = apiErrorMessage(error, 'No se pudo crear la cuenta. Inténtalo nuevamente.');
      },
      });
  }

  clearServerError(field: RegistrationField): void {
    this.serverInvalidFields[field] = false;
    this.errorMessage = '';
  }
}
