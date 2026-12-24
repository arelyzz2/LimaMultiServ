import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { FlaskApi } from '../../../api/flask-api.service';

@Component({
  imports: [FormsModule],
  selector: 'app-customization',
  styleUrl: './customization.css',
  templateUrl: './customization.html',
})
export class Customization {
  private readonly api = inject(FlaskApi);
  form = { tipo: '', cantidad: 1, tela: '', medidas: '', acabado: '', descripcion: '', usar_color_personalizado: false, color_personalizado: '#8b5a2b' };
  readonly colors = [
    ['#800020', 'Borgoña'], ['#7b2d3e', 'Vino'], ['#c5a253', 'Dorado'], ['#ffffff', 'Blanco'],
    ['#000000', 'Negro'], ['#1e4b7a', 'Azul'], ['#176b4d', 'Verde'], ['#8b5a2b', 'Marrón'],
    ['#d9c7a2', 'Beige'], ['#808080', 'Gris'],
  ];
  selectedColors: string[] = [];
  files: { diseno: File | null; referencia: File | null } = { diseno: null, referencia: null };
  submitting = false;
  errorMessage = '';
  successMessage = '';

  toggleColor(color: string, checked: boolean): void {
    this.selectedColors = checked ? [...this.selectedColors, color] : this.selectedColors.filter((item) => item !== color);
  }

  selectFile(event: Event, field: 'diseno' | 'referencia'): void {
    this.files[field] = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  submit(formRef: NgForm, designInput: HTMLInputElement, referenceInput: HTMLInputElement): void {
    this.errorMessage = '';
    this.successMessage = '';
    const body = new FormData();
    Object.entries(this.form).forEach(([key, value]) => body.append(key, String(value)));
    this.selectedColors.forEach((color) => body.append('colores', color));
    if (this.files.diseno) body.append('diseno', this.files.diseno);
    if (this.files.referencia) body.append('referencia', this.files.referencia);
    this.submitting = true;
    this.api.post<{ pedido: { id: number } }>('/pedido-personalizado', body).subscribe({
      next: ({ pedido }) => {
        this.successMessage = `Tu solicitud personalizada #${pedido.id} fue enviada.`;
        this.form = {
          tipo: '',
          cantidad: 1,
          tela: '',
          medidas: '',
          acabado: '',
          descripcion: '',
          usar_color_personalizado: false,
          color_personalizado: '#8b5a2b',
        };
        this.selectedColors = [];
        this.files = { diseno: null, referencia: null };
        formRef.resetForm(this.form);
        designInput.value = '';
        referenceInput.value = '';
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = error.error?.error ?? 'No se pudo enviar la solicitud.';
        this.submitting = false;
      },
    });
  }
}
