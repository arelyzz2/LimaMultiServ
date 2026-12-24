import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { FlaskApi } from '../../api/flask-api.service';
import { Catalog } from './catalog';

describe('Catalog', () => {
  const products = [
    {
      id: 1,
      nombre: 'Banda de honor',
      categoria: 'Bandas de honor',
      descripcion: 'Bordado ceremonial',
      imagen: 'banda.jpg',
      precio: 120,
      destacado: true,
    },
    {
      id: 2,
      nombre: 'Capa patronal',
      categoria: 'Capas patronales',
      descripcion: 'Confección artesanal',
      imagen: 'capa.jpg',
      precio: 450,
      destacado: true,
    },
  ];
  let queryParams: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    queryParams = new BehaviorSubject(convertToParamMap({}));
    await TestBed.configureTestingModule({
      imports: [Catalog],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams } },
        {
          provide: FlaskApi,
          useValue: {
            getCatalog: vi.fn(() =>
              of({ categorias: ['Bandas de honor', 'Capas patronales'], productos: products }),
            ),
          },
        },
      ],
    }).compileComponents();
  });

  it('filters all loaded products by text without case or accent sensitivity', () => {
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();
    const catalog = fixture.componentInstance;

    catalog.onSearchChange('CONFECCION');

    expect(catalog.productos.map((product) => product.nombre)).toEqual(['Capa patronal']);
    fixture.destroy();
  });

  it('combines the category filter with the text search', () => {
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();
    const catalog = fixture.componentInstance;
    queryParams.next(convertToParamMap({ categoria: 'Bandas de honor' }));
    catalog.onSearchChange('bordado');

    expect(catalog.productos.map((product) => product.nombre)).toEqual(['Banda de honor']);
    catalog.onSearchChange('confeccion');
    expect(catalog.productos).toEqual([]);
    fixture.destroy();
  });

  it('links each product to the client request form with that product selected', () => {
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();

    const requestLink = (fixture.nativeElement as HTMLElement).querySelector(
      '.card .btn',
    ) as HTMLAnchorElement;
    expect(requestLink.textContent).toContain('Realizar pedido');
    expect(requestLink.getAttribute('href')).toBe('/cuenta/solicitud?productoId=1');
    fixture.destroy();
  });

  it('resolves saved uploads and falls back to matching public assets when imageUrl is empty', () => {
    const fixture = TestBed.createComponent(Catalog);
    const catalog = fixture.componentInstance;

    expect(
      catalog.productImageSource({
        ...products[0],
        imagenUrl: '/uploads/catalogo/banda.jpg',
      }),
    ).toBe('/api/uploads/catalogo/banda.jpg');
    expect(
      catalog.productImageSource({
        ...products[0],
        imagen: '',
        imagenUrl: '',
      }),
    ).toBe('/assets/bandas-honor.png');
    expect(
      catalog.productImageSource({
        ...products[0],
        id: 3,
        nombre: 'Bandera institucional',
        categoria: 'Banderas',
        imagen: '',
      }),
    ).toBe('/assets/estandarte-apurimac.png');
    expect(
      catalog.productImageSource({
        ...products[1],
        imagen: '',
      }),
    ).toBe('/assets/capa-patronal-dorada.png');
    fixture.destroy();
  });

  it('retries a broken database image with the matching bundled asset, then reports failure', () => {
    const fixture = TestBed.createComponent(Catalog);
    const catalog = fixture.componentInstance;
    const image = document.createElement('img');
    image.src = '/api/uploads/missing.jpg';
    const event = new Event('error');
    Object.defineProperty(event, 'currentTarget', { value: image });

    catalog.onProductImageError(products[0], event);
    expect(image.getAttribute('src')).toBe('/assets/bandas-honor.png');
    expect(catalog.failedImageIds.has(products[0].id)).toBe(false);

    catalog.onProductImageError(products[0], event);
    expect(catalog.failedImageIds.has(products[0].id)).toBe(true);
    fixture.destroy();
  });

  it('opens a catalog image full-screen and closes the preview when tapped', () => {
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();

    const imageButton = (fixture.nativeElement as HTMLElement).querySelector(
      '.product-photo-expand',
    ) as HTMLButtonElement;
    imageButton.click();
    fixture.detectChanges();

    const preview = (fixture.nativeElement as HTMLElement).querySelector(
      '.image-preview',
    ) as HTMLDivElement;
    expect(preview).not.toBeNull();
    expect(preview.querySelector('img')?.getAttribute('alt')).toBe('Banda de honor');

    preview.click();
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.image-preview'),
    ).toBeNull();
    fixture.destroy();
  });
});
