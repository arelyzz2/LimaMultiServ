import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Cotizacion, Pedido } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-quote',
  styleUrl: './quote.css',
  templateUrl: './quote.html',
})
export class Quote implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  id = Number(this.route.snapshot.paramMap.get('id'));
  pedido?: Pedido;
  cotizacion?: Cotizacion;
  monto = '';
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.api.get<{ pedido: Pedido; cotizacion: Cotizacion }>(`/admin/pedidos/${this.id}/cotizacion`).subscribe({
      next: (response) => { this.pedido = response.pedido; this.cotizacion = response.cotizacion; this.monto = String(response.cotizacion.monto ?? ''); this.loading = false; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar la cotización.'; this.loading = false; },
    });
  }

  submit(): void {
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.api.post<{ cotizacion: Cotizacion }>(`/admin/pedidos/${this.id}/cotizacion`, { monto: this.monto }).subscribe({
      next: ({ cotizacion }) => { this.cotizacion = cotizacion; this.successMessage = 'La cotización quedó guardada para aprobación.'; this.saving = false; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo guardar la cotización.'; this.saving = false; },
    });
  }
}
