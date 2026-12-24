import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';
import { Pedido, Cotizacion } from '../../../api/models/domain.model';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-orders',
  styleUrl: './orders.css',
  templateUrl: './orders.html',
})
export class Orders implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  pedidos: Pedido[] = [];
  cotizaciones: Record<string, Cotizacion | undefined> = {};
  loading = true;
  errorMessage = '';
  actionMessage = '';
  busyId: number | null = null;

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.api.get<{ pedidos: Pedido[]; cotizaciones: Record<string, Cotizacion> }>('/cuenta/pedidos').subscribe({
      next: (response) => {
        this.pedidos = response.pedidos ?? [];
        this.cotizaciones = response.cotizaciones ?? {};
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudieron cargar tus pedidos.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  decideQuote(id: number, decision: 'aprobar' | 'rechazar'): void {
    this.busyId = id;
    this.errorMessage = '';
    this.actionMessage = '';
    this.api.post<{ message?: string; cotizacion: Cotizacion }>(`/cuenta/pedidos/${id}/cotizacion/${decision}`, {}).subscribe({
      next: (response) => {
        this.cotizaciones = { ...this.cotizaciones, [id]: response.cotizacion };
        this.actionMessage = response.message ?? 'Tu decisión fue registrada.';
        this.busyId = null;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo actualizar la cotización.');
        this.busyId = null;
        this.changeDetector.markForCheck();
      },
    });
  }

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}
