import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EtapaProduccion, Pedido } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-production',
  styleUrl: './production.css',
  templateUrl: './production.html',
})
export class Production implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  id = Number(this.route.snapshot.paramMap.get('id'));
  pedido?: Pedido;
  etapas: EtapaProduccion[] = [];
  loading = true;
  savingId: number | null = null;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void { this.load(); }

  load(): void {
    this.api.get<{ pedido: Pedido; etapas: EtapaProduccion[] }>(`/admin/pedidos/${this.id}/produccion`).subscribe({
      next: (response) => { this.pedido = response.pedido; this.etapas = response.etapas ?? []; this.loading = false; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar el avance de producción.'; this.loading = false; },
    });
  }

  save(stage: EtapaProduccion): void {
    this.savingId = stage.id;
    this.errorMessage = '';
    this.successMessage = '';
    this.api.post<{ etapas: EtapaProduccion[]; message?: string }>(`/admin/pedidos/${this.id}/produccion`, {
      etapa_id: stage.id, responsable: stage.responsable, estado: stage.estado,
      inicio: stage.inicio ?? '', fin: stage.fin ?? '', observaciones: stage.observaciones,
    }).subscribe({
      next: (response) => { this.etapas = response.etapas ?? this.etapas; this.successMessage = response.message ?? 'Avance de producción actualizado.'; this.savingId = null; },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo guardar esta etapa.'; this.savingId = null; },
    });
  }
}
