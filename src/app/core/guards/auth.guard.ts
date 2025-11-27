import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import Swal from 'sweetalert2';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  console.log('authGuard called for:', state.url);
  console.log('isAuthenticated:', authService.isAuthenticated());
  console.log('isTokenExpired:', authService.isTokenExpired());
  if (authService.isAuthenticated() && !authService.isTokenExpired()) {
    console.log('Access granted');
    return true;
  }
  console.log('Access denied, redirecting to /login');
  // Store the attempted URL for redirecting after login
  localStorage.setItem('redirectUrl', state.url);
  router.navigate(['/login']);
  return false;
};

// Role-based guard
export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return (route, state) => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated() || authService.isTokenExpired()) {
      localStorage.setItem('redirectUrl', state.url);
      router.navigate(['/login']);
      return false;
    }

    if (authService.hasAnyRole(allowedRoles)) {
      return true;
    }

    // Show SweetAlert2 popup instead of navigating
    Swal.fire({
      icon: 'error',
      title: 'Access Denied',
      text: 'You are not authorized to access this page.',
      timer: 3000,
      showConfirmButton: false,
      toast: true,
      timerProgressBar: true
    });

    return false;
  };
};

// Admin-specific guard
export const adminGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated() || authService.isTokenExpired()) {
    localStorage.setItem('redirectUrl', state.url);
    router.navigate(['/login']);
    return false;
  }

  // Normalize role checks to handle case variations
  if (authService.hasRole('Admin')) {
    return true;
  }

  // Show SweetAlert2 popup instead of navigating
  Swal.fire({
    icon: 'error',
    title: 'Access Denied',
    text: 'Only admins can access this page.',
    timer: 3000,
    showConfirmButton: false,
    toast: true,
    timerProgressBar: true
  });

  return false;
};