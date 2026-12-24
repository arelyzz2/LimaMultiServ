import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FlaskApi } from '../../../api/flask-api.service';
import { Orders } from './orders';

describe('Orders', () => {
  let get: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    get = vi.fn();
    await TestBed.configureTestingModule({
      imports: [Orders],
      providers: [
        provideRouter([]),
        { provide: FlaskApi, useValue: { get, post: vi.fn() } },
      ],
    }).compileComponents();
  });

  it('loads the customer orders endpoint and clears the loading state', () => {
    get.mockReturnValue(
      of({
        pedidos: [
          {
            id: 8,
            cliente: 'Clienta',
            correo: 'client@example.com',
            tipo: 'ESTANDAR',
            producto: 'Banda de honor',
            cantidad: 2,
            entrega: '2026-12-30',
            estado: 'Pendiente',
            detalle: '',
            adjuntos: [],
          },
        ],
        cotizaciones: {},
      }),
    );
    const fixture = TestBed.createComponent(Orders);

    fixture.detectChanges();

    expect(get).toHaveBeenCalledWith('/cuenta/pedidos');
    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.pedidos).toHaveLength(1);
    fixture.destroy();
  });

  it('shows an error and exits the loading state when the request fails', () => {
    get.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503, statusText: 'Unavailable' })),
    );
    const fixture = TestBed.createComponent(Orders);

    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.errorMessage).toBe('No se pudieron cargar tus pedidos.');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'No se pudieron cargar tus pedidos.',
    );
    fixture.destroy();
  });
});
