import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { FlaskApi } from '../../../api/flask-api.service';
import { InsumoInventario, MovimientoInventario } from '../../../api/models/domain.model';

interface MovementFormState {
  tipo: string;
  cantidad: string;
  motivo: string;
}

@Component({
  imports: [FormsModule],
  selector: 'app-inventory',
  styleUrl: './inventory.css',
  templateUrl: './inventory.html',
})
export class Inventory implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly cdr = inject(ChangeDetectorRef);
  items: InsumoInventario[] = [];
  movimientos: MovimientoInventario[] = [];
  itemSearch = '';
  form = { nombre: '', unidad: '', stock: 0, minimo: 0 };

  // Un formulario independiente por cada item.id
  movementForms: Record<number, MovementFormState> = {};

  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.loadInventory();
  }

  get filteredItems(): InsumoInventario[] {
    const query = this.normalizeSearch(this.itemSearch);
    if (!query) return this.items;
    return this.items.filter((item) =>
      this.normalizeSearch(`${item.nombre} ${item.unidad}`).includes(query),
    );
  }

  private normalizeSearch(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  }

  // Obtiene o crea el estado de movimiento SOLO para ese insumo
  getMovementForm(itemId: number): MovementFormState {
    if (!this.movementForms[itemId]) {
      this.movementForms[itemId] = { tipo: 'Entrada', cantidad: '', motivo: '' };
    }
    return this.movementForms[itemId];
  }

  loadInventory(): void {
    this.api
      .get<{ items: InsumoInventario[]; movimientos: MovimientoInventario[] }>('/admin/inventario')
      .subscribe({
        next: (response) => {
          this.items = response.items ?? [];
          this.movimientos = response.movimientos ?? [];
          for (const item of this.items) {
            this.getMovementForm(item.id);
          }
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.error ?? 'No se pudo cargar el inventario.';
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  addItem(addForm?: NgForm): void {
    this.send({ accion: 'crear', ...this.form }, 'El insumo se agregó.', () => {
      this.form = { nombre: '', unidad: '', stock: 0, minimo: 0 };
      addForm?.resetForm({ nombre: '', unidad: '', stock: 0, minimo: 0 });
    });
  }

  registerMovement(itemId: number): void {
    const mov = this.getMovementForm(itemId);
    const body = {
      accion: 'movimiento',
      item_id: itemId,
      tipo: mov.tipo,
      cantidad: mov.cantidad,
      motivo: mov.motivo,
    };
    // No se limpia movementForms[itemId] para que se mantenga en ese mismo registro
    this.send(body, 'El movimiento quedó registrado.');
  }

  private send(body: unknown, success: string, onSuccess?: () => void): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.submitting = true;
    this.api
      .post<{ items: InsumoInventario[]; movimientos: MovimientoInventario[]; item?: InsumoInventario }>(
        '/admin/inventario',
        body,
      )
      .subscribe({
        next: (response) => {
          if (response.items) this.items = response.items;
          if (response.movimientos) this.movimientos = response.movimientos;
          if (!response.items && response.item) this.items = [...this.items, response.item];
          if (onSuccess) onSuccess();
          this.successMessage = success;
          this.submitting = false;
          this.cdr.detectChanges();
          if (!response.items) {
            this.loadInventory();
          }
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.error ?? 'No se pudo actualizar el inventario.';
          this.submitting = false;
          this.cdr.detectChanges();
        },
      });
  }
}