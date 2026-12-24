import { DatePipe } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage, FlaskApi } from '../../api/flask-api.service';
import { Resena } from '../../api/models/domain.model';

@Component({
  imports: [DatePipe, FormsModule, RouterLink],
  selector: 'app-story',
  styleUrl: './story.css',
  templateUrl: './story.html',
})
export class Story implements OnInit {
  private readonly api = inject(FlaskApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly stars = [1, 2, 3, 4, 5];
  readonly storyImages = [
    {
      src: '/assets/capas.jpg',
      alt: 'Bordado ceremonial elaborado en el taller',
      caption: 'Bordados devocionales',
    },
    {
      src: '/assets/banda1.jpg',
      alt: 'Banda de honor bordada en dorado',
      caption: 'Bandas de honor',
    },
    {
      src: '/assets/bandera1.jpg',
      alt: 'Bandera institucional confeccionada para una ceremonia',
      caption: 'Confecciones institucionales',
    },
  ];

  resenas: Resena[] = [];
  draft = { nombre: '', calificacion: 5, comentario: '' };
  loadingResenas = true;
  sendingResena = false;
  resenasError = '';
  submitError = '';
  successMessage = '';

  ngOnInit(): void {
    this.loadResenas();
  }

  loadResenas(): void {
    this.loadingResenas = true;
    this.resenasError = '';
    this.api
      .getResenas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resenas) => {
          this.resenas = resenas;
          this.loadingResenas = false;
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          this.resenasError = apiErrorMessage(error, 'No se pudieron cargar las reseñas.');
          this.loadingResenas = false;
          this.changeDetector.markForCheck();
        },
      });
  }

  submitResena(): void {
    const nombre = this.draft.nombre.trim();
    const comentario = this.draft.comentario.trim();
    if (!nombre || !comentario) {
      this.submitError = 'Escribe tu nombre y tu reseña antes de enviarla.';
      return;
    }
    if (nombre.length > 80 || comentario.length > 1000) {
      this.submitError = 'El nombre admite hasta 80 caracteres y la reseña hasta 1000.';
      return;
    }
    if (!Number.isInteger(this.draft.calificacion) || this.draft.calificacion < 1 || this.draft.calificacion > 5) {
      this.submitError = 'Selecciona una calificación del 1 al 5.';
      return;
    }
    if (this.sendingResena) return;

    this.sendingResena = true;
    this.submitError = '';
    this.successMessage = '';
    this.api
      .createResena({ nombre, calificacion: this.draft.calificacion, comentario })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resena) => {
          this.resenas = [resena, ...this.resenas];
          this.draft = { nombre: '', calificacion: 5, comentario: '' };
          this.successMessage = '¡Gracias! Tu reseña ya está publicada.';
          this.sendingResena = false;
          this.changeDetector.markForCheck();
        },
        error: (error: unknown) => {
          this.submitError = apiErrorMessage(error, 'No se pudo enviar tu reseña. Inténtalo nuevamente.');
          this.sendingResena = false;
          this.changeDetector.markForCheck();
        },
      });
  }
}
