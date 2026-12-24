import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage, FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule],
  selector: 'app-profile',
  styleUrl: './profile.css',
  templateUrl: './profile.html',
})
export class Profile implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly changeDetector = inject(ChangeDetectorRef);
  profile = { nombre: '', correo: '', telefono: '', clave_actual: '', clave_nueva: '', confirmar_clave: '' };
  foto: File | null = null;
  loading = true;
  saving = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    this.api.get<{ cliente: { nombre: string; correo: string; telefono?: string } }>('/cuenta/perfil').subscribe({
      next: ({ cliente }) => {
        this.profile = { ...this.profile, nombre: cliente.nombre, correo: cliente.correo, telefono: cliente.telefono ?? '' };
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar tu perfil.');
        this.loading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  selectPhoto(event: Event): void {
    this.foto = (event.target as HTMLInputElement).files?.[0] ?? null;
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
    this.api.post<{ message?: string }>('/cuenta/perfil', body).subscribe({
      next: (response) => {
        this.successMessage = response.message ?? 'Tus datos se actualizaron correctamente.';
        this.profile.clave_actual = '';
        this.profile.clave_nueva = '';
        this.profile.confirmar_clave = '';
        this.foto = null;
        this.saving = false;
        this.changeDetector.markForCheck();
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo guardar tu perfil.');
        this.saving = false;
        this.changeDetector.markForCheck();
      },
    });
  }
}
