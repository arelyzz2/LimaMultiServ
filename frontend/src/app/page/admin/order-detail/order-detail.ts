import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';
import { Pedido } from '../../../api/models/domain.model';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-order-detail',
  styleUrl: './order-detail.css',
  templateUrl: './order-detail.html',
})
export class OrderDetail implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  id = Number(this.route.snapshot.paramMap.get('id'));
  pedido?: Pedido;
  form = { estado: 'Pendiente', entrega: '', detalle: '' };
  readonly estados = ['Pendiente', 'En proceso', 'Terminado'];
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.api.get<{ pedido: Pedido }>(`/admin/pedido/${this.id}`).subscribe({
      next: ({ pedido }) => {
        this.pedido = pedido;
        this.form = { estado: pedido.estado, entrega: pedido.entrega ?? '', detalle: pedido.detalle ?? '' };
        this.loading = false;
      },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar el detalle del pedido.'; this.loading = false; },
    });
  }

  submit(): void {
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.api.post<{ pedido: Pedido; message?: string }>(`/admin/pedido/${this.id}`, this.form).subscribe({
      next: (response) => { this.pedido = response.pedido; this.successMessage = response.message ?? 'El pedido se actualizó.'; this.saving = false; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo actualizar el pedido.'; this.saving = false; },
    });
  }
}
