import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-register',
  styleUrl: './register.css',
  templateUrl: './register.html',
})
export class Register {
  private readonly api = inject(FlaskApi);
  nombre = '';
  correo = '';
  clave = '';
  message = '';
  errorMessage = '';

  submit(): void {
    this.message = '';
    this.errorMessage = '';
    this.api.register({ nombre: this.nombre, correo: this.correo, clave: this.clave }).subscribe({
      next: () => {
        this.message = 'Cuenta creada. Ya puedes iniciar sesión.';
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo crear la cuenta. Inténtalo nuevamente.';
      },
    });
  }
}
