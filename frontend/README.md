# LimaMultiServ frontend

Angular 22 application using standalone routes and standard CSS. Flask remains
available alongside the Angular client: existing server-rendered routes are
preserved while JSON endpoints are exposed under `/api`.

## Run locally

Start Flask from `backend-flask/limamultiserv` with its existing environment
variables and then run Angular:

```powershell
cd frontend
npm start
```

Open `http://localhost:4200`. The Angular development proxy forwards `/api` to
Flask at `http://127.0.0.1:5000`.

## Structure

- `src/app/api/`: typed Flask HTTP client and domain interfaces.
- `src/app/environments/`: API base URL configuration for production/development.
- `src/app/guard/`: client/admin route guards backed by the Flask session endpoint.
- `src/app/observable/`: shared reactive session state.
- `src/app/page/`: standalone Angular views.
- `src/app/navbar/`, `src/app/footer/`: shared site components.
- `src/styles.css`: migrated Flask global stylesheet; static images are in `public/assets/`.
- `src/app/app.routes.ts`: Angular routes aligned with the existing URL structure.

The home, catalog, story, login, registration, customer dashboard, and admin
dashboard views use Angular templates. JSON endpoints currently cover session
auth, public catalog data, customer dashboard/orders/chat, and admin dashboard,
orders, customers, catalog, and chat. Remaining account/admin views and their
write operations still need API contracts and Angular migration; the existing
Flask HTML routes remain available during that work.

## Commands

```powershell
npm start
npm run build
npm test
```
