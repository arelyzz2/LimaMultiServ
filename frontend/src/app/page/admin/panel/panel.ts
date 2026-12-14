import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pedido } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-admin-panel',
  styleUrl: './panel.css',
  templateUrl: './panel.html',
})
export class Panel implements OnInit {
  private readonly api = inject(FlaskApi);
  resumen: [string, number, string][] = [];
  recientes: Pedido[] = [];
  proximas: Pedido[] = [];
  errorMessage = '';

  ngOnInit(): void {
    this.api
      .get<{ resumen: [string, number, string][]; recientes: Pedido[]; proximas: Pedido[] }>('/admin')
      .subscribe({
        next: (response) => {
          this.resumen = response.resumen;
          this.recientes = response.recientes;
          this.proximas = response.proximas;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.error ?? 'No se pudo cargar el panel del negocio.';
        },
      });
  }

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}
