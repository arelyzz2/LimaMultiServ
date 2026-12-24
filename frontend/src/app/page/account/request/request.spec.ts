import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FlaskApi } from '../../../api/flask-api.service';
import { Producto } from '../../../api/models/domain.model';
import { Request } from './request';

describe('Request', () => {
  const products: Producto[] = [
    {
      id: 1,
      nombre: 'Banda de honor',
      categoria: 'Bandas',
      descripcion: 'Bordado ceremonial',
      precio: 45,
      imagen: '',
      imagenUrl: '',
      destacado: false,
    },
    {
      id: 2,
      nombre: 'Capa patronal',
      categoria: 'Capas',
      descripcion: 'Diseño artesanal',
      precio: 120,
      imagen: '',
      imagenUrl: '',
      destacado: false,
    },
  ];
  const api = {
    getCatalog: vi.fn(() => of({ categorias: ['Bandas', 'Capas'], productos: products })),
    post: vi.fn(),
  };

  beforeEach(async () => {
    api.getCatalog.mockClear();
    api.post.mockReset();
    await TestBed.configureTestingModule({
      imports: [Request],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ productoId: '2' }) } },
        },
        { provide: FlaskApi, useValue: api },
      ],
    }).compileComponents();
  });

  it('filters selectable order products by accent-insensitive text and category', () => {
    const fixture = TestBed.createComponent(Request);
    fixture.detectChanges();
    const request = fixture.componentInstance;

    request.query = 'CEREMONIAL';
    expect(request.filteredProducts.map((product) => product.id)).toEqual([1]);

    request.query = '';
    request.categoria = 'Capas';
    expect(request.filteredProducts.map((product) => product.id)).toEqual([2]);
    fixture.destroy();
  });

  it('preselects the product requested from the public catalog', () => {
    const fixture = TestBed.createComponent(Request);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProductId).toBe(2);
    fixture.destroy();
  });

  it('uses the bundled product image when no image is saved', () => {
    const fixture = TestBed.createComponent(Request);
    fixture.detectChanges();

    expect(fixture.componentInstance.productImageSource(products[0])).toBe(
      '/assets/bandas-honor.png',
    );
    fixture.destroy();
  });

  it('opens a product image full-screen and closes the preview when tapped', () => {
    const fixture = TestBed.createComponent(Request);
    fixture.detectChanges();

    (
      (fixture.nativeElement as HTMLElement).querySelector(
        '.order-product-image',
      ) as HTMLButtonElement
    ).click();
    expect(fixture.componentInstance.selectedImage).toEqual({
      source: '/assets/bandas-honor.png',
      alt: 'Banda de honor',
    });
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.image-preview img')?.getAttribute('alt'),
    ).toBe('Banda de honor');

    (fixture.nativeElement as HTMLElement)
      .querySelector('.image-preview')!
      .dispatchEvent(new Event('click', { bubbles: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedImage).toBeNull();
    fixture.destroy();
  });

  it('submits the selected product, quantity, and delivery date', () => {
    api.post.mockReturnValue(of({ pedido: { id: 42 } }));
    const fixture = TestBed.createComponent(Request);
    fixture.detectChanges();
    const request = fixture.componentInstance;
    request.selectedProductId = 1;
    request.cantidad = 3;
    request.fechaEntrega = request.minimumDeliveryDate;

    request.submit();

    expect(api.post).toHaveBeenCalledWith('/pedido-normal', {
      productoId: 1,
      cantidad: 3,
      fechaEntrega: request.minimumDeliveryDate,
    });
    expect(request.successMessage).toContain('#42');
    fixture.destroy();
  });
});
