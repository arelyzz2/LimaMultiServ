import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FlaskApi } from '../../../api/flask-api.service';
import { Producto } from '../../../api/models/domain.model';
import { productImageSource } from '../../../api/product-image';
import { environment } from '../../../environments/environment';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-product',
  styleUrl: './product.css',
  templateUrl: './product.html',
})
export class Product implements OnInit, OnDestroy {
  private readonly api = inject(FlaskApi);
  private readonly route = inject(ActivatedRoute);
  private readonly changeDetector = inject(ChangeDetectorRef);
  id = this.route.snapshot.paramMap.get('id');
  categorias: [string, string][] = [];
  form = {
    nombre: '',
    categoria: '',
    precio: '' as string | number,
    descripcion: '',
    destacado: false,
  };
  imagen: File | null = null;
  previewImage = '';
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    if (this.id) {
      this.api.get<{ producto: Producto; categorias: [string, string][] }>(`/admin/catalogo/${this.id}/editar`).subscribe({
        next: (response) => {
          this.categorias = response.categorias ?? [];
          this.form = { nombre: response.producto.nombre, categoria: response.producto.categoria, precio: response.producto.precio === null ? '' : String(response.producto.precio), descripcion: response.producto.descripcion, destacado: response.producto.destacado };
          this.previewImage = productImageSource(response.producto, environment.apiUrl);
          this.loading = false;
          this.changeDetector.markForCheck();
        },
        error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudo cargar el producto.'; this.loading = false; this.changeDetector.markForCheck(); },
      });
    } else {
      this.api.get<{ categorias: [string, string][] }>('/admin/catalogo').subscribe({
        next: (response) => { this.categorias = response.categorias ?? []; this.form.categoria = this.categorias[0]?.[0] ?? ''; this.loading = false; this.changeDetector.markForCheck(); },
        error: (error: HttpErrorResponse) => { this.errorMessage = error.error?.error ?? 'No se pudieron cargar las categorías.'; this.loading = false; this.changeDetector.markForCheck(); },
      });
    }
  }

  ngOnDestroy(): void {
    if (this.previewImage.startsWith('blob:')) URL.revokeObjectURL(this.previewImage);
  }

  selectImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const image = input.files?.[0] ?? null;
    this.errorMessage = '';
    if (!image) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type)) {
      this.errorMessage = 'La imagen debe ser JPG, PNG o WEBP.';
      input.value = '';
      return;
    }
    if (image.size > 10 * 1024 * 1024) {
      this.errorMessage = 'La imagen no puede superar los 10 MB.';
      input.value = '';
      return;
    }
    if (this.previewImage.startsWith('blob:')) URL.revokeObjectURL(this.previewImage);
    this.imagen = image;
    this.previewImage = URL.createObjectURL(image);
  }

  submit(form?: NgForm, imageInput?: HTMLInputElement): void {
    if (
      this.form.precio === '' ||
      !Number.isFinite(Number(this.form.precio)) ||
      Number(this.form.precio) < 0
    ) {
      this.errorMessage = 'Ingresa el precio del producto.';
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    const body = new FormData();
    Object.entries(this.form).forEach(([key, value]) => body.append(key, String(value)));
    if (this.imagen) body.append('imagen', this.imagen);
    const path = this.id ? `/admin/catalogo/${this.id}/editar` : '/admin/catalogo/nuevo';
    this.api.post<{ producto: Producto; message?: string }>(path, body).subscribe({
      next: (response) => {
        this.successMessage = response.message
          ?? (this.id ? 'Producto actualizado exitosamente.' : 'Producto registrado exitosamente.');
        this.saving = false;
        if (!this.id) {
          this.prepareForNextProduct(form, imageInput);
        }
        this.changeDetector.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo guardar el producto.';
        this.saving = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private prepareForNextProduct(form?: NgForm, imageInput?: HTMLInputElement): void {
    if (this.previewImage.startsWith('blob:')) URL.revokeObjectURL(this.previewImage);
    this.form = {
      nombre: '',
      categoria: this.form.categoria || this.categorias[0]?.[0] || '',
      precio: '',
      descripcion: '',
      destacado: false,
    };
    this.imagen = null;
    this.previewImage = '';
    if (imageInput) imageInput.value = '';
    form?.resetForm(this.form);
  }
}
