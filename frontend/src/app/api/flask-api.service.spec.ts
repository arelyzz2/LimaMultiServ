import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FlaskApi } from './flask-api.service';

describe('FlaskApi authentication endpoints', () => {
  let api: FlaskApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(FlaskApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('falls back to the owner endpoint and maps its response to the session user', async () => {
    const response = firstValueFrom(
      api.login({ correo: 'owner@example.com', clave: 'owner-password' }),
    );
    const clientRequest = http.expectOne('/api/auth/login');

    expect(clientRequest.request.method).toBe('POST');
    expect(clientRequest.request.body).toEqual({
      email: 'owner@example.com',
      password: 'owner-password',
    });
    clientRequest.flush(null, {
      status: 401,
      statusText: 'Unauthorized',
    });
    const ownerRequest = http.expectOne('/api/auth/owner/login');
    expect(ownerRequest.request.method).toBe('POST');
    expect(ownerRequest.request.body).toEqual({
      email: 'owner@example.com',
      password: 'owner-password',
    });
    ownerRequest.flush({
      email: 'owner@example.com',
      nombre: 'Dueña',
      telefono: '',
      foto: '',
    });

    await expect(response).resolves.toEqual({
      correo: 'owner@example.com',
      nombre: 'Dueña',
      rol: 'ADMIN',
      dueno: true,
      telefono: '',
      foto: '',
    });
  });

  it('returns a client session when client credentials are accepted', async () => {
    const response = firstValueFrom(
      api.login({ correo: 'client@example.com', clave: 'client-password' }),
    );
    const request = http.expectOne('/api/auth/login');

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'client@example.com',
      password: 'client-password',
    });
    request.flush({
      correo: 'client@example.com',
      nombre: 'Clienta',
      rol: 'CLIENTE',
      dueno: false,
      telefono: '',
      foto: '',
    });

    await expect(response).resolves.toMatchObject({
      correo: 'client@example.com',
      dueno: false,
    });
  });

  it('maps client registration form fields to the Spring request DTO', async () => {
    const response = firstValueFrom(
      api.register({
        nombre: 'Clienta',
        correo: 'client@example.com',
        clave: 'client-password',
      }),
    );
    const request = http.expectOne('/api/auth/register');

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      nombre: 'Clienta',
      email: 'client@example.com',
      password: 'client-password',
    });
    request.flush({ message: 'Cuenta creada.' });

    await expect(response).resolves.toEqual({ message: 'Cuenta creada.' });
  });

  it('loads the session from Spring and adapts product records to the catalog view', async () => {
    const session = firstValueFrom(api.getSession());
    const sessionRequest = http.expectOne('/api/auth/session');
    expect(sessionRequest.request.method).toBe('GET');
    expect(sessionRequest.request.withCredentials).toBe(true);
    sessionRequest.flush({ user: null });
    await expect(session).resolves.toEqual({ user: null });

    const catalog = firstValueFrom(api.getCatalog());
    const productsRequest = http.expectOne('/api/productos');
    expect(productsRequest.request.method).toBe('GET');
    productsRequest.flush([
      {
        id: 1,
        nombre: 'Banda de honor',
        categoria: 'Bandas',
        descripcion: 'Bordado ceremonial',
        precioBase: 120,
        imagenUrl: '/assets/banda.jpg',
        destacado: true,
      },
    ]);

    await expect(catalog).resolves.toEqual({
      categorias: ['Bandas'],
      productos: [
        {
          id: 1,
          nombre: 'Banda de honor',
          categoria: 'Bandas',
          descripcion: 'Bordado ceremonial',
          precio: 120,
          imagen: '',
          imagenUrl: '/assets/banda.jpg',
          destacado: true,
        },
      ],
    });
  });
});
