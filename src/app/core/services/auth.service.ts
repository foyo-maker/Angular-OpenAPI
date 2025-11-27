import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { LoginRequest, LoginResponse } from '../../services/models';
import { UserService } from '../../services/services/user.service';

export interface User {
  id: number;
  name: string | null;
  email: string | null;
  role: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private userService = inject(UserService);
  private router = inject(Router);

  private isAuthenticatedSignal = signal<boolean>(false);
  private currentUserSignal = signal<User | null>(null);

  // Public read-only signals
  public isAuthenticated = this.isAuthenticatedSignal.asReadonly();
  public currentUser = this.currentUserSignal.asReadonly();

  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'auth_user';

  constructor() {
    this.checkAuthState();
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.userService
      .login({
        body: credentials,
      })
      .pipe(
        tap((response) => {
          this.setAuthData(response);
        }),
        catchError((error) => {
          console.error('Login failed:', error);
          throw error;
        })
      );
  }

  logout(): void {
    this.clearAuthData();
    this.router.navigate(['/login']);
  }

  refreshToken(): Observable<LoginResponse> {
    const token = this.getToken();
    if (!token) {
      this.clearAuthData();
      this.router.navigate(['/login']);
      return of();
    }

    console.warn('Refresh token not implemented in UserService');
    return of();
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  isTokenExpired(): boolean {
    // Since LoginResponse doesn't include expires field,
    // you might need to implement token expiry checking differently
    // For now, return false or implement JWT token parsing if using JWT
    return false;
  }

  getCurrentUser(): User | null {
    return this.currentUserSignal();
  }

  hasRole(role: string): boolean {
    const user = this.getCurrentUser();
    return user?.role === role || false;
  }

  hasAnyRole(roles: string[]): boolean {
    const user = this.getCurrentUser();
    return roles.includes(user?.role || '') || false;
  }

  refreshCurrentUser(): void {
    const userData = localStorage.getItem(this.USER_KEY);
    if (userData) {
      try {
        const user: User = JSON.parse(userData);
        this.currentUserSignal.set(user);
        this.isAuthenticatedSignal.set(true);
      } catch {
        console.error('Failed to parse user data from localStorage');
        this.clearAuthData();
      }
    } else {
      this.clearAuthData();
    }
  }

  private setAuthData(response: LoginResponse): void {
    if (response.token) {
      localStorage.setItem(this.TOKEN_KEY, response.token);
    }

    const user: User = {
      id: response.id || 0,
      name: response.name || null,
      email: response.email || null,
      role: response.role || null,
    };

    localStorage.setItem(this.USER_KEY, JSON.stringify(user));

    this.isAuthenticatedSignal.set(true);
    this.currentUserSignal.set(user);
  }

  private clearAuthData(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);

    this.isAuthenticatedSignal.set(false);
    this.currentUserSignal.set(null);
  }

  private checkAuthState(): void {
    const token = this.getToken();
    const userData = localStorage.getItem(this.USER_KEY);

    if (token && userData && !this.isTokenExpired()) {
      try {
        const user: User = JSON.parse(userData);
        this.isAuthenticatedSignal.set(true);
        this.currentUserSignal.set(user);
      } catch {
        this.clearAuthData();
      }
    } else {
      this.clearAuthData();
    }
  }
}