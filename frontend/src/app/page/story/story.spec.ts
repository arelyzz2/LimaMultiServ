import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FlaskApi } from '../../api/flask-api.service';
import { Resena } from '../../api/models/domain.model';
import { Story } from './story';

describe('Story', () => {
  const review: Resena = {
    id: 1,
    nombre: 'María',
    calificacion: 5,
    comentario: 'Excelente trabajo y atención.',
    creado_en: '2026-12-23T10:00:00',
  };
  const api = {
    getResenas: vi.fn(),
    createResena: vi.fn(),
  };

  beforeEach(async () => {
    api.getResenas.mockReset();
    api.createResena.mockReset();
    api.getResenas.mockReturnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [Story],
      providers: [provideRouter([]), { provide: FlaskApi, useValue: api }],
    }).compileComponents();
  });

  it('shows three workshop images and publishes a customer review immediately', () => {
    api.createResena.mockReturnValue(of(review));
    const fixture = TestBed.createComponent(Story);
    fixture.detectChanges();
    const story = fixture.componentInstance;

    expect(fixture.nativeElement.querySelectorAll('.story-gallery-grid figure')).toHaveLength(3);

    story.draft = {
      nombre: '  María  ',
      calificacion: 5,
      comentario: '  Excelente trabajo y atención.  ',
    };
    story.submitResena();
    fixture.detectChanges();

    expect(api.createResena).toHaveBeenCalledWith({
      nombre: 'María',
      calificacion: 5,
      comentario: 'Excelente trabajo y atención.',
    });
    expect(story.resenas).toEqual([review]);
    expect(story.successMessage).toContain('ya está publicada');
    expect(story.draft).toEqual({ nombre: '', calificacion: 5, comentario: '' });
    fixture.destroy();
  });

  it('shows a clear error when review submission fails', () => {
    api.createResena.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(Story);
    fixture.detectChanges();
    const story = fixture.componentInstance;
    story.draft = { nombre: 'María', calificacion: 4, comentario: 'Muy bueno' };

    story.submitResena();

    expect(story.submitError).toContain('No se pudo enviar tu reseña');
    expect(story.sendingResena).toBe(false);
    fixture.destroy();
  });
});
