import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { firstValueFrom, isObservable, of, throwError } from 'rxjs';
import { FlaskApi } from '../api/flask-api.service';
import { UsuarioSesion } from '../api/models/domain.model';
import { adminGuard } from '../guard/admin.guard';
import { authGuard } from '../guard/auth.guard';
import { SessionService } from '../observable/session.service';
import { Login } from './login/login';
import { Register } from './register/register';

describe('Authentication flow', () => {
  let api: {
    login: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
  };
  let session: {
    setSession: ReturnType<typeof vi.fn>;
  };
  let route: {
    snapshot: {
      queryParamMap: {
        get: (name: string) => string | null;
      };
    };
  };
  let router: Router;

  beforeEach(() => {
    api = {
      login: vi.fn(),
      register: vi.fn(),
    };
    session = {
      setSession: vi.fn(),
    };
    route = {
      snapshot: {
        queryParamMap: {
          get: () => null,
        },
      },
    };
    TestBed.configureTestingModule({
      imports: [Login, Register],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: FlaskApi, useValue: api },
        { provide: SessionService, useValue: session },
      ],
    });
    router = TestBed.inject(Router);
  });

  it('navigates to login with registration confirmation and email after successful registration', () => {
    api.register.mockReturnValue(of({ message: 'Cuenta creada.' }));
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    fixture.componentInstance.nombre = 'Clienta';
    fixture.componentInstance.correo = 'client@example.com';
    fixture.componentInstance.clave = 'secret1';
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(api.register).toHaveBeenCalledWith({
      nombre: 'Clienta',
      correo: 'client@example.com',
      clave: 'secret1',
    });
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { registrado: 'true', correo: 'client@example.com' },
    });
    fixture.destroy();
  });

  it('marks all required registration fields red when submitted empty', async () => {
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(api.register).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('input.input-invalid').length,
    ).toBe(3);
    fixture.destroy();
  });

  it('marks an already registered email red and explains the conflict', () => {
    api.register.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { error: 'Este correo ya tiene una cuenta.' },
          }),
      ),
    );
    const fixture = TestBed.createComponent(Register);
    fixture.detectChanges();
    fixture.componentInstance.nombre = 'Clienta';
    fixture.componentInstance.correo = 'client@example.com';
    fixture.componentInstance.clave = 'secret1';
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement)
        .querySelector('input[name="correo"]')
        ?.classList.contains('input-invalid'),
    ).toBe(true);
    expect(fixture.componentInstance.errorMessage).toContain('ya tiene una cuenta');
    fixture.destroy();
  });

  it('marks login fields red and shows a generic message for invalid credentials', () => {
    api.login.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    fixture.componentInstance.correo = 'missing@example.com';
    fixture.componentInstance.clave = 'secret1';
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const inputs = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'input.input-invalid',
    );
    expect(inputs.length).toBe(2);
    expect(fixture.componentInstance.errorMessage).toContain('No encontramos una cuenta válida');
    fixture.destroy();
  });

  it('shows registration confirmation and pre-fills the registered email', () => {
    const queryParams = new Map([
      ['registrado', 'true'],
      ['correo', 'client@example.com'],
    ]);
    route.snapshot.queryParamMap.get = (name) => queryParams.get(name) ?? null;
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    expect(fixture.componentInstance.registrationMessage).toBe(
      'Registro correcto. Ahora inicia sesión para entrar a tu panel.',
    );
    expect(fixture.componentInstance.correo).toBe('client@example.com');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Registro correcto. Ahora inicia sesión para entrar a tu panel.',
    );
    fixture.destroy();
  });

  it.each([
    {
      user: {
        correo: 'client@example.com',
        nombre: 'Clienta',
        rol: 'CLIENTE',
        dueno: false,
      },
      destination: '/cuenta',
    },
    {
      user: {
        correo: 'owner@example.com',
        nombre: 'Dueña',
        rol: 'ADMIN',
        dueno: true,
      },
      destination: '/admin',
    },
  ])('stores the authenticated user and routes to their role panel', ({ user, destination }) => {
    api.login.mockReturnValue(of(user));
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);

    fixture.detectChanges();
    fixture.componentInstance.correo = user.correo;
    fixture.componentInstance.clave = 'secure-password';
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(session.setSession).toHaveBeenCalledWith(user);
    expect(navigateByUrl).toHaveBeenCalledWith(destination);
    fixture.destroy();
  });

  it('allows an authenticated client to enter the account panel', async () => {
    const user: UsuarioSesion = {
      correo: 'client@example.com',
      nombre: 'Clienta',
      rol: 'CLIENTE',
      dueno: false,
    };
    const sessionService = {
      restore: vi.fn(() => of(user)),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SessionService, useValue: sessionService },
      ],
    });

    const guardResult = TestBed.runInInjectionContext(() =>
      authGuard(
        {} as never,
        { url: '/cuenta' } as never,
      ),
    );
    const result = isObservable(guardResult)
      ? await firstValueFrom(guardResult)
      : await guardResult;

    expect(result).toBe(true);
    expect(sessionService.restore).toHaveBeenCalled();
  });

  it.each([
    {
      user: { correo: 'owner@example.com', nombre: 'Dueña', rol: 'ADMIN', dueno: true },
      expected: true,
    },
    {
      user: { correo: 'client@example.com', nombre: 'Clienta', rol: 'CLIENTE', dueno: false },
      expected: false,
    },
  ])('allows admin routes only for ADMIN sessions', async ({ user, expected }) => {
    const sessionService = {
      restore: vi.fn(() => of(user)),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SessionService, useValue: sessionService },
      ],
    });

    const guardResult = TestBed.runInInjectionContext(() => adminGuard({} as never, {} as never));
    const result = isObservable(guardResult)
      ? await firstValueFrom(guardResult)
      : await guardResult;

    expect(result === true).toBe(expected);
  });
});
