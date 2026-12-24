import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-recovery',
  styleUrl: './recovery.css',
  templateUrl: './recovery.html',
})
export class Recovery {
  private readonly api = inject(FlaskApi);
  form = { tipo_cuenta: 'cliente', identificador: '', codigo: '', nueva_password: '', confirmar_password: '' };
  etapa: 'solicitar' | 'verificar' = 'solicitar';
  submitting = false;
  errorMessage = '';
  successMessage = '';

  submit(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.etapa === 'verificar' && this.form.nueva_password !== this.form.confirmar_password) {
      this.errorMessage = 'La nueva contraseña y su confirmación no coinciden.';
      return;
    }
    this.submitting = true;
    const body = this.etapa === 'solicitar'
      ? { etapa: this.etapa, tipo_cuenta: this.form.tipo_cuenta, identificador: this.form.identificador }
      : { etapa: this.etapa, tipo_cuenta: this.form.tipo_cuenta, identificador: this.form.identificador, codigo: this.form.codigo, nueva_password: this.form.nueva_password, confirmar_password: this.form.confirmar_password };
    this.api.post<{ message?: string; etapa?: 'verificar' }>('/recuperar', body).subscribe({
      next: (response) => {
        if (response.etapa === 'verificar') this.etapa = 'verificar';
        this.successMessage = response.message ?? 'La contraseña se restableció correctamente.';
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo completar la recuperación.';
        this.submitting = false;
      },
    });
  }
}
