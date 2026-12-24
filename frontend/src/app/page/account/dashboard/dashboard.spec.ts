import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Cliente, Pedido } from '../../../api/models/domain.model';
import { FlaskApi } from '../../../api/flask-api.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  const cliente: Cliente = {
    nombre: 'María Pérez',
    correo: 'maria@example.com',
    telefono: '987654321',
  };
  const orders: Pedido[] = [
    {
      id: 8,
      cliente: cliente.nombre,
      correo: cliente.correo,
      tipo: 'Pedido estándar',
      producto: 'Banda de honor',
      cantidad: 1,
      entrega: '2026-12-30',
      estado: 'Pendiente',
      detalle: '',
      adjuntos: [],
    },
    {
      id: 4,
      cliente: cliente.nombre,
      correo: cliente.correo,
      tipo: 'Pedido personalizado',
      producto: '',
      cantidad: 2,
      entrega: null,
      estado: 'En proceso',
      detalle: '',
      adjuntos: [],
    },
  ];
  const api = { get: vi.fn() };

  beforeEach(async () => {
    api.get.mockReset();
    api.get.mockImplementation((path: string) =>
      path === '/cuenta/perfil' ? of({ cliente }) : of({ pedidos: orders }),
    );
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), { provide: FlaskApi, useValue: api }],
    }).compileComponents();
  });

  it('counts the customer orders and shows the latest real activity first', () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    const dashboard = fixture.componentInstance;
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(api.get).toHaveBeenCalledWith('/cuenta/perfil');
    expect(api.get).toHaveBeenCalledWith('/cuenta/pedidos');
    expect(dashboard.total).toBe(2);
    expect(dashboard.pendientes).toBe(1);
    expect(dashboard.recentActivity.map((pedido) => pedido.id)).toEqual([8, 4]);
    expect(content).toContain('Pedidos realizados');
    expect(content).toContain('Mi actividad reciente');
    expect(content).toContain('Pedido #8 · Banda de honor');
    expect(content).toContain('Pedido #4 · Pedido personalizado');
    fixture.destroy();
  });
});
