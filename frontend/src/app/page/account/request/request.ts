import {
  ChangeDetectorRef,
  Component,
  HostListener,
  OnInit,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';
import { defaultProductImage, productImageSource } from '../../../api/product-image';
import { Producto } from '../../../api/models/domain.model';
import { environment } from '../../../environments/environment';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-request',
  styleUrl: './request.css',
  templateUrl: './request.html',
})
export class Request implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  private readonly changeDetector = inject(ChangeDetectorRef);
  productos: Producto[] = [];
  selectedProductId: number | null = null;
  cantidad = 1;
  query = '';
  categoria = '';
  fechaEntrega = '';
  readonly minimumDeliveryDate = this.todayAsInputValue();
  readonly failedImageIds = new Set<number>();
  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';
  selectedImage: { source: string; alt: string } | null = null;

  ngOnInit(): void {
    this.api.getCatalog().subscribe({
      next: (response) => {
        this.productos = response.productos ?? [];
        const productId = Number(this.route.snapshot.queryParamMap.get('productoId'));
        if (
          Number.isSafeInteger(productId) &&
          this.productos.some((product) => product.id === productId)
        ) {
          this.selectedProductId = productId;
        }
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar el catálogo.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  get categorias(): string[] {
    return [...new Set(this.productos.map((product) => product.categoria))];
  }

  get filteredProducts(): Producto[] {
    const query = this.normalize(this.query);
    return this.productos.filter((product) => {
      const matchesCategory = !this.categoria || product.categoria === this.categoria;
      const productText = this.normalize(
        `${product.nombre} ${product.categoria} ${product.descripcion}`,
      );
      return matchesCategory && (!query || productText.includes(query));
    });
  }

  productImageSource(product: Producto): string {
    return productImageSource(product, environment.apiUrl);
  }

  openImagePreview(product: Producto): void {
    const source = this.productImageSource(product);
    if (source) {
      this.selectedImage = { source, alt: product.nombre };
      this.changeDetector.markForCheck();
    }
  }

  closeImagePreview(): void {
    this.selectedImage = null;
    this.changeDetector.markForCheck();
  }

  @HostListener('document:keydown.escape')
  closeImagePreviewOnEscape(): void {
    this.closeImagePreview();
  }

  formatPrice(price: number | null): string {
    return price === null ? 'Precio a coordinar' : `S/ ${price.toFixed(2)}`;
  }

  onProductImageError(product: Producto, event: Event): void {
    const image = event.currentTarget;
    if (!(image instanceof HTMLImageElement)) return;

    const fallback = defaultProductImage(product);
    if (fallback && image.dataset['fallbackApplied'] !== 'true' && image.getAttribute('src') !== fallback) {
      image.dataset['fallbackApplied'] = 'true';
      image.src = fallback;
      return;
    }
    this.failedImageIds.add(product.id);
    this.changeDetector.markForCheck();
  }

  submit(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.selectedProductId === null) {
      this.errorMessage = 'Selecciona un producto del catálogo.';
      return;
    }
    if (!this.fechaEntrega || this.fechaEntrega < this.minimumDeliveryDate) {
      this.errorMessage = 'Selecciona una fecha de entrega válida.';
      return;
    }
    this.submitting = true;
    this.api.post<{ pedido: { id: number }; message?: string }>('/pedido-normal', {
      productoId: this.selectedProductId,
      cantidad: this.cantidad,
      fechaEntrega: this.fechaEntrega,
    }).subscribe({
      next: ({ pedido }) => {
        this.successMessage = `Tu pedido #${pedido.id} fue registrado.`;
        this.submitting = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo registrar el pedido.');
        this.submitting = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private normalize(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  private todayAsInputValue(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
