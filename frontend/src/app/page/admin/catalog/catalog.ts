import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { productImageSource } from '../../../api/product-image';
import { Producto } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';
import { environment } from '../../../environments/environment';

@Component({
  imports: [RouterLink],
  selector: 'app-catalog',
  styleUrl: './catalog.css',
  templateUrl: './catalog.html',
})
export class Catalog implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  productos: Producto[] = [];
  loading = true;
  errorMessage = '';
  successMessage = '';
  deletingId: number | null = null;

  ngOnInit(): void { this.load(); }

  imageSource(product: Producto): string {
    return productImageSource(product, environment.apiUrl);
  }

  load(): void {
    this.api.get<{ productos: Producto[] }>('/admin/catalogo').subscribe({
      next: (response) => { this.productos = response.productos ?? []; this.loading = false; this.changeDetector.markForCheck(); },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar el catálogo.'; this.loading = false; this.changeDetector.markForCheck(); },
    });
  }

  deleteProduct(product: Producto): void {
    if (!window.confirm(`¿Eliminar «${product.nombre}» del catálogo?`)) return;
    this.deletingId = product.id;
    this.errorMessage = '';
    this.successMessage = '';
    this.api.post<{ message?: string }>(`/admin/catalogo/${product.id}/eliminar`, {}).subscribe({
      next: (response) => { this.productos = this.productos.filter((item) => item.id !== product.id); this.successMessage = response.message ?? 'Producto eliminado.'; this.deletingId = null; this.changeDetector.markForCheck(); },
      error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo eliminar el producto.'; this.deletingId = null; this.changeDetector.markForCheck(); },
    });
  }
}
