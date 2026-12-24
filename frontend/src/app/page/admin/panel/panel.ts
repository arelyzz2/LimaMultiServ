import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-admin-panel',
  styleUrl: './panel.css',
  templateUrl: './panel.html',
})
export class Panel implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly cdr = inject(ChangeDetectorRef);

  resumen: [string, string | number, string][] = [
    ['Total pedidos', 0, '▤'],
    ['Clientes', 0, '♙'],
    ['Pendientes', 0, '◷'],
    ['Ingresos (S/)', '0.00', 'S/'],
  ];

  recientes: any[] = [];
  proximas: any[] = [];
  filtroTexto = '';
  filtroEstado = '';
  errorMessage = '';

  ngOnInit(): void {
    this.api.get<any>('/admin').subscribe({
      next: (res) => {
        const ingresos = Number(res.ingresos ?? 0).toFixed(2);
        this.resumen = [
          ['Total pedidos', res.pedidos ?? 0, '▤'],
          ['Clientes', res.clientes ?? 0, '♙'],
          ['Pendientes', res.pendientes ?? 0, '◷'],
          ['Ingresos (S/)', ingresos, 'S/'],
        ];
        this.cdr.detectChanges();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cargar el panel del negocio.';
        this.cdr.detectChanges();
      },
    });

    this.api.get<{ pedidos: any[] }>('/admin/pedidos').subscribe({
      next: (res) => {
        const lista = (res.pedidos ?? []).map((p) => ({
          id: p.id,
          cliente: p.cliente?.nombres ?? p.cliente ?? 'Cliente',
          producto: p.producto?.nombre ?? p.producto ?? '',
          tipo: p.tipo ?? 'Personalizado',
          cantidad: p.cantidad ?? 1,
          entrega: p.fechaEntrega ?? p.entrega ?? null,
          estado: p.estado ?? 'REGISTRADO',
        }));

        this.recientes = lista;
        this.proximas = lista
          .filter((p) => p.entrega && p.estado !== 'CANCELADO' && p.estado !== 'ENTREGADO')
          .slice(0, 5);
        this.cdr.detectChanges();
      },
      error: () => {},
    });
  }

  get recientesFiltrados(): any[] {
    const q = this.filtroTexto.trim().toLowerCase();
    return this.recientes.filter((p) => {
      const texto = `${p.id} ${p.cliente} ${p.producto} ${p.tipo}`.toLowerCase();
      const coincideTexto = !q || texto.includes(q);
      const coincideEstado = !this.filtroEstado || p.estado === this.filtroEstado;
      return coincideTexto && coincideEstado;
    });
  }

  formatDate(date: string | null): string {
    if (!date) return 'Por coordinar';
    const soloFecha = String(date).slice(0, 10);
    return new Date(`${soloFecha}T00:00:00`).toLocaleDateString('es-PE');
  }
}