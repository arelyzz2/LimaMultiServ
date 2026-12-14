import { Routes } from '@angular/router';
import { adminGuard } from './guard/admin.guard';
import { authGuard } from './guard/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'inicio',
    loadComponent: () => import('./page/home/home').then((page) => page.Home),
  },
  {
    path: 'catalogo',
    loadComponent: () => import('./page/catalog/catalog').then((page) => page.Catalog),
  },
  {
    path: 'nuestra-historia',
    loadComponent: () => import('./page/story/story').then((page) => page.Story),
  },
  {
    path: 'login',
    loadComponent: () => import('./page/login/login').then((page) => page.Login),
  },
  {
    path: 'registro',
    loadComponent: () => import('./page/register/register').then((page) => page.Register),
  },
  {
    path: 'recuperar',
    loadComponent: () => import('./page/recovery/recovery').then((page) => page.Recovery),
  },
  {
    path: 'cuenta',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./page/account/dashboard/dashboard').then((page) => page.Dashboard),
  },
  {
    path: 'cuenta/pedidos',
    canActivate: [authGuard],
    loadComponent: () => import('./page/account/orders/orders').then((page) => page.Orders),
  },
  {
    path: 'cuenta/pagos/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./page/account/payments/payments').then((page) => page.Payments),
  },
  {
    path: 'cuenta/solicitud',
    canActivate: [authGuard],
    loadComponent: () => import('./page/account/request/request').then((page) => page.Request),
  },
  {
    path: 'cuenta/personalizar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./page/account/customization/customization').then((page) => page.Customization),
  },
  {
    path: 'cuenta/perfil',
    canActivate: [authGuard],
    loadComponent: () => import('./page/account/profile/profile').then((page) => page.Profile),
  },
  {
    path: 'cuenta/chat',
    canActivate: [authGuard],
    loadComponent: () => import('./page/account/chat/chat').then((page) => page.Chat),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/panel/panel').then((page) => page.Panel),
  },
  {
    path: 'admin/pedidos',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/orders/orders').then((page) => page.Orders),
  },
  {
    path: 'admin/pedidos/nuevo',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/new-order/new-order').then((page) => page.NewOrder),
  },
  {
    path: 'admin/pedidos/:id/cotizacion',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/quote/quote').then((page) => page.Quote),
  },
  {
    path: 'admin/pedidos/:id/produccion',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/production/production').then((page) => page.Production),
  },
  {
    path: 'admin/pedidos/:id',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/order-detail/order-detail').then((page) => page.OrderDetail),
  },
  {
    path: 'admin/pagos',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/payments/payments').then((page) => page.Payments),
  },
  {
    path: 'admin/inventario',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/inventory/inventory').then((page) => page.Inventory),
  },
  {
    path: 'admin/reportes',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/reports/reports').then((page) => page.Reports),
  },
  {
    path: 'admin/conversaciones',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/conversations/conversations').then((page) => page.Conversations),
  },
  {
    path: 'admin/conversaciones/:email',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/conversation/conversation').then((page) => page.Conversation),
  },
  {
    path: 'admin/clientes',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./page/admin/customers/customers').then((page) => page.Customers),
  },
  {
    path: 'admin/catalogo',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/catalog/catalog').then((page) => page.Catalog),
  },
  {
    path: 'admin/catalogo/nuevo',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/product/product').then((page) => page.Product),
  },
  {
    path: 'admin/catalogo/:id',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/product/product').then((page) => page.Product),
  },
  {
    path: 'admin/calendario',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/calendar/calendar').then((page) => page.Calendar),
  },
  {
    path: 'admin/perfil',
    canActivate: [adminGuard],
    loadComponent: () => import('./page/admin/profile/profile').then((page) => page.Profile),
  },
  { path: '**', redirectTo: 'inicio' },
];
