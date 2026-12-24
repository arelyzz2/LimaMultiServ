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
    canActivateChild: [authGuard],
    loadComponent: () => import('./layout/account-layout/account-layout').then((layout) => layout.AccountLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./page/account/dashboard/dashboard').then((page) => page.Dashboard),
      },
      {
        path: 'pedidos',
        loadComponent: () => import('./page/account/orders/orders').then((page) => page.Orders),
      },
      {
        path: 'pagos/:id',
        loadComponent: () => import('./page/account/payments/payments').then((page) => page.Payments),
      },
      {
        path: 'solicitud',
        loadComponent: () => import('./page/account/request/request').then((page) => page.Request),
      },
      {
        path: 'personalizar',
        loadComponent: () =>
          import('./page/account/customization/customization').then((page) => page.Customization),
      },
      {
        path: 'perfil',
        loadComponent: () => import('./page/account/profile/profile').then((page) => page.Profile),
      },
      {
        path: 'chat',
        loadComponent: () => import('./page/account/chat/chat').then((page) => page.Chat),
      },
    ],
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    canActivateChild: [adminGuard],
    loadComponent: () => import('./layout/admin-layout/admin-layout').then((layout) => layout.AdminLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./page/admin/panel/panel').then((page) => page.Panel),
      },
      {
        path: 'panel',
        loadComponent: () => import('./page/admin/panel/panel').then((page) => page.Panel),
      },
      {
        path: 'pedidos',
        loadComponent: () => import('./page/admin/orders/orders').then((page) => page.Orders),
      },
      {
        path: 'pedidos/nuevo',
        loadComponent: () => import('./page/admin/new-order/new-order').then((page) => page.NewOrder),
      },
      {
        path: 'pedidos/:id/cotizacion',
        loadComponent: () => import('./page/admin/quote/quote').then((page) => page.Quote),
      },
      {
        path: 'pedidos/:id/produccion',
        loadComponent: () =>
          import('./page/admin/production/production').then((page) => page.Production),
      },
      {
        path: 'pedidos/:id',
        loadComponent: () =>
          import('./page/admin/order-detail/order-detail').then((page) => page.OrderDetail),
      },
      {
        path: 'inventario',
        loadComponent: () => import('./page/admin/inventory/inventory').then((page) => page.Inventory),
      },
      {
        path: 'reportes',
        loadComponent: () => import('./page/admin/reports/reports').then((page) => page.Reports),
      },
      {
        path: 'conversaciones',
        loadComponent: () =>
          import('./page/admin/conversations/conversations').then((page) => page.Conversations),
      },
      {
        path: 'conversaciones/:email',
        loadComponent: () =>
          import('./page/admin/conversation/conversation').then((page) => page.Conversation),
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./page/admin/customers/customers').then((page) => page.Customers),
      },
      {
        path: 'catalogo',
        loadComponent: () => import('./page/admin/catalog/catalog').then((page) => page.Catalog),
      },
      {
        path: 'catalogo/nuevo',
        loadComponent: () => import('./page/admin/product/product').then((page) => page.Product),
      },
      {
        path: 'catalogo/:id',
        loadComponent: () => import('./page/admin/product/product').then((page) => page.Product),
      },
      {
        path: 'calendario',
        loadComponent: () => import('./page/admin/calendar/calendar').then((page) => page.Calendar),
      },
      {
        path: 'perfil',
        loadComponent: () => import('./page/admin/profile/profile').then((page) => page.Profile),
      },
    ],
  },
  { path: '**', redirectTo: 'inicio' },
];