import { Routes } from '@angular/router';
import { adminGuard, authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'company',
    loadComponent: () =>
      import('./pages/company/company.component').then(
        (m) => m.CompanyComponent
      ),
    canActivate: [authGuard],
  },
  {
    path: 'activity-type',
    loadComponent: () =>
      import('./pages/activity-type/activity-type.component').then(
        (m) => m.ActivityTypeComponent
      ),
    canActivate: [adminGuard],
  },
  {
    path: 'system-using',
    loadComponent: () =>
      import('./pages/system-using/system-using.component').then(
        (m) => m.SystemUsingComponent
      ),
    canActivate: [adminGuard],
  },
  {
    path: 'area',
    loadComponent: () =>
      import('./pages/area/area.component').then(
        (m) => m.AreaComponent
      ),
    canActivate: [adminGuard],
  },
  {
    path: 'customer-type',
    loadComponent: () =>
      import('./pages/customer-type/customer-type.component').then(
        (m) => m.CustomerTypeComponent
      ),
    canActivate: [adminGuard],
  },
  {
    path: 'user',
    loadComponent: () =>
      import('./pages/user/user.component').then(
        (m) => m.UserComponent
      ),
    canActivate: [adminGuard],
  },
   
  {
    path: 'activity-call',
    loadComponent: () =>
      import('./pages/activity-call/activity-call.component').then(
        (m) => m.ActivityCallComponent
      ),
    canActivate: [authGuard],
  },
  
  {
    path: 'admin',
    loadComponent: () =>
      import('./pages/admin/admin.component').then((m) => m.AdminComponent),
    canActivate: [roleGuard(['admin'])],
  },
  {
    path: '',
    redirectTo: '/dashboard',
    pathMatch: 'full',
  },
  {
    path: 'unauthorized',
    loadComponent: () =>
      import('./pages/unauthorized/unauthorized.component').then(
        (m) => m.UnauthorizedComponent
      ),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./components/not-found/not-found.component').then(
        (m) => m.NotFoundComponent
      ),
  },
];