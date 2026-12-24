import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-new-order',
  styleUrl: './new-order.css',
  templateUrl: './new-order.html',
})
export class NewOrder implements OnInit {
  private readonly api = inject(FlaskApi);
  clientes: { nombre: string }[] = [];
  tipos: string[] = [];
  form = { cliente: '', tipo: '', cantidad: 1, entrega: '', detalle: '' };
  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    let remaining = 2;
    const done = (): void => { remaining -= 1; if (!remaining) this.loading = false; };
    this.api.get<{ clientes: { cliente: { nombre: string } }[] }>('/admin/clientes').subscribe({
      next: (response) => { this.clientes = (response.clientes ?? []).map((item) => item.cliente); done(); },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar la lista de clientes.'; done(); },
    });
    this.api.get<{ categorias: [string, string][] }>('/admin/catalogo').subscribe({
      next: (response) => { this.tipos = [...(response.categorias ?? []).map(([name]) => name), 'Prenda personalizada']; this.form.tipo = this.tipos[0] ?? ''; done(); },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar el catálogo de tipos.'; done(); },
    });
  }

  submit(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.submitting = true;
    this.api.post<{ pedido: { id: number } }>('/admin/pedidos/nuevo', this.form).subscribe({
      next: ({ pedido }) => { this.successMessage = `El pedido #${pedido.id} quedó registrado.`; this.submitting = false; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo registrar el pedido.'; this.submitting = false; },
    });
  }
}
