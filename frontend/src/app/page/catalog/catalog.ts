import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Producto } from '../../api/models/domain.model';
import { FlaskApi } from '../../api/flask-api.service';

@Component({
  imports: [RouterLink],
  selector: 'app-catalog',
  styleUrl: './catalog.css',
  templateUrl: './catalog.html',
})
export class Catalog implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  categorias: string[] = [];
  productos: Producto[] = [];
  categoria = '';
  busqueda = '';
  errorMessage = '';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.categoria = params.get('categoria') ?? '';
      this.busqueda = params.get('q') ?? '';
      this.loadCatalog();
    });
  }

  formatPrice(price: number | null): string {
    return price === null ? 'Precio a coordinar' : `S/ ${price.toFixed(2)}`;
  }

  private loadCatalog(): void {
    let params = new HttpParams();
    if (this.categoria) {
      params = params.set('categoria', this.categoria);
    }
    if (this.busqueda) {
      params = params.set('q', this.busqueda);
    }

    this.errorMessage = '';
    this.api
      .get<{ categorias: string[]; productos: Producto[] }>('/catalogo', params)
      .subscribe({
        next: (response) => {
          this.categorias = response.categorias;
          this.productos = response.productos;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = error.error?.error ?? 'No se pudo cargar el catálogo.';
        },
      });
  }
}
