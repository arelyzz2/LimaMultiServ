import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FlaskApi } from '../../../api/flask-api.service';

export interface ReporteItem {
  id: number;
  clienteNombre: string;
  clienteCorreo: string;
  clienteTelefono: string;
  producto: string;
  tipo: string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  estado: string;
  fechaEntrega: string;
  especificaciones: string;
}

export interface ReporteResumen {
  totalPedidos: number;
  totalAprobado: number;
  totalPendiente: number;
}

@Component({
  imports: [DecimalPipe, FormsModule],
  selector: 'app-reports',
  styleUrl: './reports.css',
  templateUrl: './reports.html',
})
export class Reports implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly cdr = inject(ChangeDetectorRef);

  reportes: ReporteItem[] = [];
  resumen: ReporteResumen = { totalPedidos: 0, totalAprobado: 0, totalPendiente: 0 };
  seleccionado: ReporteItem | null = null;

  buscar = '';
  estado = '';
  desde = '';
  hasta = '';

  loading = true;
  busyId: number | null = null;
  errorMessage = '';
  mensaje = '';

  ngOnInit(): void {
    this.cargarReportes();
  }

  cargarReportes(): void {
    this.loading = true;
    this.errorMessage = '';

    const params = new URLSearchParams();
    if (this.buscar.trim()) params.set('buscar', this.buscar.trim());
    if (this.estado) params.set('estado', this.estado);
    if (this.desde) params.set('desde', this.desde);
    if (this.hasta) params.set('hasta', this.hasta);

    const qs = params.toString();
    const url = qs ? `/admin/reportes?${qs}` : '/admin/reportes';

    this.api.get<{ reportes: ReporteItem[]; resumen: ReporteResumen }>(url).subscribe({
      next: (response) => {
        this.reportes = response.reportes ?? [];
        this.resumen = response.resumen ?? { totalPedidos: 0, totalAprobado: 0, totalPendiente: 0 };
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudieron cargar los reportes.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  verLectura(r: ReporteItem): void {
    this.seleccionado = r;
  }

  cerrarLectura(): void {
    this.seleccionado = null;
  }

  decidirPago(id: number, accion: 'ACEPTAR' | 'RECHAZAR'): void {
    this.mensaje = '';
    this.errorMessage = '';
    this.busyId = id;

    this.api.post<{ message: string; estado: string }>(`/admin/reportes/${id}/pago`, { accion }).subscribe({
      next: (response) => {
        this.mensaje = response.message ?? 'Pago actualizado correctamente.';
        this.busyId = null;
        if (this.seleccionado?.id === id) {
          this.seleccionado = { ...this.seleccionado, estado: response.estado };
        }
        this.cargarReportes();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo actualizar el estado del pago.';
        this.busyId = null;
        this.cdr.detectChanges();
      },
    });
  }

  generarBoleta(r: ReporteItem): void {
    const w = window.open('', '_blank', 'width=420,height=600');
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Boleta #${r.id} - LimaMultiServ</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #392b26; }
            h2 { color: #7b2d3e; margin-bottom: 4px; }
            hr { border: none; border-top: 1px dashed #b9a99d; margin: 12px 0; }
            .row { display: flex; justify-content: space-between; margin: 6px 0; font-size: 14px; }
            .total { font-size: 18px; font-weight: bold; color: #7b2d3e; }
          </style>
        </head>
        <body>
          <h2>LimaMultiServ</h2>
          <small>Boleta de Venta / Comprobante de Pago</small>
          <hr />
          <div class="row"><span>Pedido:</span><strong>#${r.id}</strong></div>
          <div class="row"><span>Cliente:</span><span>${r.clienteNombre}</span></div>
          <div class="row"><span>Correo:</span><span>${r.clienteCorreo}</span></div>
          <div class="row"><span>Teléfono:</span><span>${r.clienteTelefono || '-'}</span></div>
          <div class="row"><span>Entrega:</span><span>${r.fechaEntrega || '-'}</span></div>
          <div class="row"><span>Estado:</span><strong>${r.estado}</strong></div>
          <hr />
          <div class="row"><span>${r.producto} (${r.cantidad})</span><span>S/ ${Number(r.total).toFixed(2)}</span></div>
          <hr />
          <div class="row total"><span>TOTAL:</span><span>S/ ${Number(r.total).toFixed(2)}</span></div>
          <p style="margin-top:24px; text-align:center;"><small>Gracias por su preferencia</small></p>
          <script>window.print();</script>
        </body>
      </html>
    `);
    w.document.close();
  }

  imprimirTodo(): void {
    window.print();
  }
}