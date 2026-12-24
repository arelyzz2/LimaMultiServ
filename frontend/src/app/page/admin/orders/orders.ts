import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';
import { Pedido } from '../../../api/models/domain.model';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-orders',
  styleUrl: './orders.css',
  templateUrl: './orders.html',
})
export class Orders implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly cdr = inject(ChangeDetectorRef);
  pedidos: Pedido[] = [];
  estado = '';
  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    const params = new HttpParams().set('estado', this.estado);
    this.api.get<{ pedidos: Pedido[] }>('/admin/pedidos', params).subscribe({
      next: (response) => {
        this.pedidos = response.pedidos ?? [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudieron cargar los pedidos.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  filter(state: string): void {
    this.estado = state;
    this.loading = true;
    this.errorMessage = '';
    this.loadOrders();
  }

  formatDate(date: string | null): string {
    return date ? new Date(`${date}T00:00:00`).toLocaleDateString('es-PE') : 'Por coordinar';
  }
}