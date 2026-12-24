import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FlaskApi } from '../../../api/flask-api.service';
import { Calendar } from './calendar';

describe('Calendar', () => {
  let api: { get: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = { get: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [Calendar],
      providers: [provideRouter([]), { provide: FlaskApi, useValue: api }],
    }).compileComponents();
  });

  it('shows the month calendar and delivery orders after the API responds', () => {
    api.get.mockReturnValue(
      of({
        semanas: [[0, 0, 0, 1, 2, 3, 4]],
        dias: {
          '3': [
            {
              id: 17,
              cliente: 'María',
              correo: 'maria@example.com',
              tipo: 'Pedido estándar',
              producto: 'Banda de honor',
              cantidad: 1,
              entrega: '2026-12-03',
              estado: 'Pendiente',
              detalle: '',
              adjuntos: [],
            },
          ],
        },
        titulo: 'Diciembre 2026',
        anterior: '2026-11',
        siguiente: '2027-01',
        hoy: 0,
        sin_fecha: [],
      }),
    );
    const fixture = TestBed.createComponent(Calendar);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.hasMonthOrders).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Diciembre 2026');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('María');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Banda de honor');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Pendiente');
    fixture.destroy();
  });

  it('shows an empty state when the selected month has no deliveries', () => {
    api.get.mockReturnValue(
      of({
        semanas: [[1, 2, 3, 4, 5, 6, 7]],
        dias: {},
        titulo: 'Enero 2027',
        anterior: '2026-12',
        siguiente: '2027-02',
        hoy: 0,
        sin_fecha: [],
      }),
    );
    const fixture = TestBed.createComponent(Calendar);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.hasMonthOrders).toBe(false);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No hay entregas programadas para Enero 2027.',
    );
    fixture.destroy();
  });

  it('stops loading and shows a retryable error when the API fails', () => {
    api.get.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { error: 'No se pudo consultar la agenda.' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(Calendar);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.errorMessage).toBe('No se pudo consultar la agenda.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Reintentar');
    fixture.destroy();
  });
});
