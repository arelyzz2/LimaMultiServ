import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged, map, Subject, timeout } from 'rxjs';
import { defaultProductImage, productImageSource } from '../../api/product-image';
import { Producto } from '../../api/models/domain.model';
import { apiErrorMessage, FlaskApi } from '../../api/flask-api.service';
import { environment } from '../../environments/environment';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-catalog',
  styleUrl: './catalog.css',
  templateUrl: './catalog.html',
})
export class Catalog implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly searchChanges = new Subject<string>();
  categorias: string[] = [];
  productos: Producto[] = [];
  readonly failedImageIds = new Set<number>();
  private allProducts: Producto[] = [];
  categoria = '';
  busqueda = '';
  loading = true;
  errorMessage = '';
  selectedImage: { source: string; alt: string } | null = null;

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(
        map((params) => ({
          categoria: params.get('categoria') ?? '',
          busqueda: params.get('q') ?? '',
        })),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ categoria, busqueda }) => {
        this.categoria = categoria;
        this.busqueda = busqueda;
        this.filterProducts();
      });

    this.api
      .getCatalog()
      .pipe(timeout(10000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.categorias = response.categorias ?? [];
          this.allProducts = response.productos ?? [];
          this.filterProducts();
          this.loading = false;
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          this.errorMessage = apiErrorMessage(error, 'No se pudo cargar el catálogo.');
          this.productos = [];
          this.loading = false;
          this.changeDetector.markForCheck();
        },
      });

    this.searchChanges
      .pipe(
        map((query) => query.trim()),
        debounceTime(250),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((query) => {
        this.updateSearch(query);
      });
  }

  onSearchChange(query: string): void {
    this.busqueda = query;
    this.filterProducts();
    this.searchChanges.next(query);
  }

  searchNow(): void {
    const query = this.busqueda.trim();
    this.busqueda = query;
    this.filterProducts();
    this.updateSearch(query);
  }

  clearFilters(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null, categoria: null },
      replaceUrl: true,
    });
  }

  formatPrice(price: number | null): string {
    return price === null ? 'Precio a coordinar' : `S/ ${price.toFixed(2)}`;
  }

  productImageSource(product: Producto): string {
    return productImageSource(product, environment.apiUrl);
  }

  openImagePreview(source: string, alt: string): void {
    if (source) {
      this.selectedImage = { source, alt };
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

  onProductImageError(producto: Producto, event: Event): void {
    const image = event.currentTarget;
    if (!(image instanceof HTMLImageElement)) return;

    const fallback = defaultProductImage(producto);
    if (fallback && image.dataset['fallbackApplied'] !== 'true' && image.getAttribute('src') !== fallback) {
      image.dataset['fallbackApplied'] = 'true';
      image.src = fallback;
      return;
    }
    this.failedImageIds.add(producto.id);
    this.changeDetector.markForCheck();
  }

  private updateSearch(query: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: query || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private filterProducts(): void {
    const query = this.normalizeSearch(this.busqueda);
    this.productos = this.allProducts.filter((product) => {
      const matchesCategory = !this.categoria || product.categoria === this.categoria;
      const searchableText = this.normalizeSearch(
        `${product.nombre} ${product.categoria} ${product.descripcion}`,
      );
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }

  private normalizeSearch(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

}
