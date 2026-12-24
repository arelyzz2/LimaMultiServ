import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Cliente, Pedido } from '../../../api/models/domain.model';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  cliente?: Cliente;
  pedidos: Pedido[] = [];
  total = 0;
  pendientes = 0;
  errorMessage = '';
  loading = true;

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      profile: this.api.get<{ cliente: Cliente }>('/cuenta/perfil'),
      orders: this.api.get<{ pedidos: Pedido[] }>('/cuenta/pedidos'),
    }).subscribe({
      next: ({ profile, orders }) => {
        this.cliente = profile.cliente;
        this.pedidos = [...(orders.pedidos ?? [])].sort((a, b) => b.id - a.id);
        this.total = this.pedidos.length;
        this.pendientes = this.pedidos.filter((pedido) => pedido.estado === 'Pendiente').length;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar tu resumen.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  get recentActivity(): Pedido[] {
    return this.pedidos.slice(0, 5);
  }

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}
