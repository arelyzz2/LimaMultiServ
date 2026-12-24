import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FlaskApi } from '../../../api/flask-api.service';
import { Product } from './product';

describe('Admin product form', () => {
  const api = {
    get: vi.fn(() => of({ categorias: [['Bandas', '']] as [string, string][] })),
    post: vi.fn(),
  };

  beforeEach(async () => {
    api.get.mockClear();
    api.post.mockReset();
    await TestBed.configureTestingModule({
      imports: [Product],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
        { provide: FlaskApi, useValue: api },
      ],
    }).compileComponents();
  });

  it('sends multipart product details and shows the successful registration message', () => {
    api.post.mockReturnValue(of({ message: 'Producto registrado exitosamente.' }));
    const fixture = TestBed.createComponent(Product);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    form.form = {
      nombre: 'Banda de honor',
      categoria: 'Bandas',
      precio: '120',
      descripcion: 'Bordado ceremonial',
      destacado: false,
    };

    form.submit();

    expect(api.post).toHaveBeenCalledWith(
      '/admin/catalogo/nuevo',
      expect.any(FormData),
    );
    const requestBody = api.post.mock.calls[0][1] as FormData;
    expect(requestBody.get('nombre')).toBe('Banda de honor');
    expect(requestBody.get('precio')).toBe('120');
    expect(form.successMessage).toBe('Producto registrado exitosamente.');
    expect(form.form).toEqual({
      nombre: '',
      categoria: 'Bandas',
      precio: '',
      descripcion: '',
      destacado: false,
    });
    expect(form.imagen).toBeNull();
    expect(form.previewImage).toBe('');
    fixture.destroy();
  });

  it('requires a price before attempting to save', () => {
    const fixture = TestBed.createComponent(Product);
    fixture.detectChanges();

    fixture.componentInstance.submit();

    expect(api.post).not.toHaveBeenCalled();
    expect(fixture.componentInstance.errorMessage).toBe('Ingresa el precio del producto.');
    fixture.destroy();
  });
});
