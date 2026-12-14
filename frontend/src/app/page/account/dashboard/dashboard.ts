import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cliente, Pedido } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly api = inject(FlaskApi);
  cliente?: Cliente;
  pedidos: Pedido[] = [];
  total = 0;
  pendientes = 0;
  errorMessage = '';

  ngOnInit(): void {
    this.api
      .get<{ cliente: Cliente; pedidos: Pedido[]; total: number; pendientes: number }>('/cuenta')
      .subscribe({
        next: (response) => {
          this.cliente = response.cliente;
          this.pedidos = response.pedidos;
          this.total = response.total;
          this.pendientes = response.pendientes;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.error ?? 'No se pudo cargar tu panel.';
        },
      });
  }

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}
