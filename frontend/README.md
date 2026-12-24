# LimaMultiServ frontend

Angular 22 application using standalone routes and standard CSS. The Angular
development proxy sends `/api` requests to the Spring Boot backend.

## Run locally

Start the Spring Boot backend in one terminal from the repository root:

```powershell
Set-Location backend\LimaMultiServ
mvn spring-boot:run
```

Spring Boot listens on `http://localhost:8080`. In a second terminal, start
Angular from the repository root:

```powershell
Set-Location frontend
npm start
```

Open `http://localhost:4200`. `angular.json` enables `proxy.conf.json` for the
development server, forwarding `/api` to Spring Boot at `http://localhost:8080`.

Spring Boot exposes `/api/clientes`, `/api/productos`, `/api/pedidos`, and
`/api/auth/owner/...`. Customer authentication is provided by
`/api/auth/register`, `/api/auth/login`, `/api/auth/session`, and
`/api/auth/logout`; customer credentials are stored in the separate
`cuentas_clientes` table, with passwords hashed using BCrypt. This account table
does not yet create or link rows in the business `clientes` table.

The profile and customer/owner chat use Spring Boot endpoints under
`/api/cuenta/...` and `/api/admin/...`. Other legacy account/order workflows
still use Flask-specific endpoints such as `/api/pedido-normal`,
`/api/pedido-personalizado`, and `/api/recuperar`, which require their own
backend migration before they work through this proxy.
Product images can be stored in `UPLOADS_LOCATION` (defaults to `uploads/`)
and referenced as `/uploads/<relative-path>` in `productos.imagenUrl`; Spring
serves them through `/api/uploads/...`. Existing `/assets/...` URLs continue
to be served by Angular.

## Structure

- `src/app/api/`: typed API client and domain interfaces.
- `src/app/environments/`: API base URL configuration for production/development.
- `src/app/guard/`: client/admin route guards backed by the Spring session endpoint.
- `src/app/observable/`: shared reactive session state.
- `src/app/page/`: standalone Angular views.
- `src/app/navbar/`, `src/app/footer/`: shared site components.
- `src/styles.css`: migrated Flask global stylesheet; static images are in `public/assets/`.
- `src/app/app.routes.ts`: Angular routes aligned with the existing URL structure.

Public pages, authentication, customer account pages, and administration views
are implemented as Angular templates under `src/app/page/`. Catalog search
filters live by product name, category, or description while preserving the
selected category.

## Commands

```powershell
npm start
npm run build
npm test
```
