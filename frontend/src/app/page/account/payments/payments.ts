import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';
import { Pago, Pedido } from '../../../api/models/domain.model';

@Component({
  imports: [FormsModule, DecimalPipe],
  selector: 'app-payments',
  styleUrl: './payments.css',
  templateUrl: './payments.html',
})
export class Payments implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  pedido?: Pedido;
  pagos: Pago[] = [];
  form = { monto: '', metodo: '', referencia: '' };
  comprobante: File | null = null;
  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.loadPayments();
  }

  loadPayments(): void {
    this.api.get<{ pedido: Pedido; pagos: Pago[] }>(`/cuenta/pedidos/${this.id}/pagos`).subscribe({
      next: (response) => {
        this.pedido = response.pedido;
        this.pagos = response.pagos ?? [];
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cargar el historial de pagos.';
        this.loading = false;
      },
    });
  }

  selectReceipt(event: Event): void {
    this.comprobante = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  submit(): void {
    this.errorMessage = '';
    this.successMessage = '';
    const body = new FormData();
    Object.entries(this.form).forEach(([key, value]) => body.append(key, value));
    if (this.comprobante) body.append('comprobante', this.comprobante);
    this.submitting = true;
    this.api.post<{ pago: Pago }>(`/cuenta/pedidos/${this.id}/pagos`, body).subscribe({
      next: () => {
        this.successMessage = 'El pago se registró correctamente.';
        this.form = { monto: '', metodo: '', referencia: '' };
        this.comprobante = null;
        this.submitting = false;
        this.loadPayments();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo registrar el pago.';
        this.submitting = false;
      },
    });
  }
}
