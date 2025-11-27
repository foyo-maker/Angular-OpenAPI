import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
} from '@angular/forms';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { LoginRequest } from '../../services/models';
import Swal from 'sweetalert2';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private toastService = inject(ToastService);

  loginForm: FormGroup;
  isLoading = false;
  showPassword = false;

  constructor() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
    });
  }

  markAllFieldsAsTouched(): void {
    Object.keys(this.loginForm.controls).forEach((key) => {
      this.loginForm.get(key)?.markAsTouched();
    });
  }
togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }
  onSubmit(): void {
    if (this.loginForm.valid) {
      this.isLoading = true;

      // Create LoginRequest object
      const loginRequest: LoginRequest = {
        email: this.loginForm.value.email,
        password: this.loginForm.value.password,
      };

      this.authService.login(loginRequest).subscribe({
        next: (response) => {
          this.isLoading = false;

          // Check for redirect URL
          const redirectUrl =
            localStorage.getItem('redirectUrl') || '/dashboard';
          localStorage.removeItem('redirectUrl');

          this.router.navigate([redirectUrl]);

          this.toastService.showSuccessToast(`Welcome back, ${response.name || response.email}!`);
        },
        error: (error) => {
          this.isLoading = false;
          console.error('Login error:', error);
          this.toastService.showErrorToast(error.error?.message || 'Invalid email or password');
        },
      });
    } else {
      this.markAllFieldsAsTouched();
    }
  }
}