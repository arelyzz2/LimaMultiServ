import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule],
  selector: 'app-profile',
  styleUrl: './profile.css',
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly cdr = inject(ChangeDetectorRef);
  profile = { nombre: '', correo: '', telefono: '', clave_actual: '', clave_nueva: '', confirmar_clave: '' };
  foto: File | null = null;
  fotoPreview: string | null = null;
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.api.get<{ nombre: string; correo: string; telefono?: string; foto?: string }>('/admin/perfil').subscribe({
      next: (response) => {
        this.profile = { ...this.profile, nombre: response.nombre, correo: response.correo, telefono: response.telefono ?? '' };
        if (response.foto) {
          this.fotoPreview = response.foto;
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo cargar tu perfil.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  selectPhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.foto = file;
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.fotoPreview = reader.result as string;
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    }
  }

  submit(): void {
    this.errorMessage = '';
    this.successMessage = '';
    if (this.profile.clave_nueva !== this.profile.confirmar_clave) {
      this.errorMessage = 'La nueva contraseña y su confirmación no coinciden.';
      return;
    }
    const body = new FormData();
    Object.entries(this.profile).forEach(([key, value]) => body.append(key, value));
    if (this.foto) body.append('foto', this.foto);
    this.saving = true;
    this.api.post<{ message?: string; foto?: string }>('/admin/perfil', body).subscribe({
      next: (response) => {
        this.successMessage = response.message ?? 'Tus datos se actualizaron correctamente.';
        if (response.foto) {
          this.fotoPreview = response.foto;
        }
        this.profile.clave_actual = '';
        this.profile.clave_nueva = '';
        this.profile.confirmar_clave = '';
        this.foto = null;
        this.saving = false;
        this.cdr.detectChanges();
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo guardar tu perfil.';
        this.saving = false;
        this.cdr.detectChanges();
      },
    });
  }
}