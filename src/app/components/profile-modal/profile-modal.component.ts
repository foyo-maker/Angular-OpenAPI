import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { UserService } from '../../services/services';
import { AuthService } from '../../core/services/auth.service';
import { UserRequest, UserResponse } from '../../services/models';
import Swal from 'sweetalert2';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-profile-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile-modal.component.html',
  styleUrl: './profile-modal.component.scss',
})
export class ProfileModalComponent {
  @Input() visible = false;
  @Input() user: UserResponse | null = null;
  @Output() close = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private authService = inject(AuthService);
  private toastService = inject(ToastService);

  profileForm: FormGroup;
  isLoading = false;
  showCurrentPassword = false;
  showNewPassword = false;
  constructor() {
    this.profileForm = this.fb.group({
      name: ['', [Validators.required, Validators.pattern(/^[a-zA-Z\s\-']+$/)]],
      email: [{ value: '', disabled: true }],
      currentPassword: [''],
      password: [''],
    });
  }

  ngOnChanges(): void {
    if (this.user) {
      this.profileForm.patchValue({
        name: this.user.name,
        email: this.user.email,
      });
    }
  }
  toggleCurrentPasswordVisibility(): void {
    this.showCurrentPassword = !this.showCurrentPassword;
  }

  toggleNewPasswordVisibility(): void {
    this.showNewPassword = !this.showNewPassword;
  }
  onSubmit(): void {
    if (this.profileForm.valid) {
      this.isLoading = true;
      const userRequest: UserRequest = {
        name: this.profileForm.value.name?.trim(),
        currentPassword: this.profileForm.value.currentPassword?.trim() || undefined,
        password: this.profileForm.value.password?.trim() || undefined,
      };

      const userId = this.user?.id;
      if (!userId) {
        this.toastService.showErrorToast('No user logged in.');
        this.isLoading = false;
        return;
      }

      this.userService.patchUser({ id: userId, body: userRequest }).subscribe({
        next: (updatedUser) => {
          // Update localStorage with the key 'auth_user' to match AuthService
          localStorage.setItem('auth_user', JSON.stringify(updatedUser));
          this.refreshCurrentUser(userId);
          this.isLoading = false;
          this.toastService.showSuccessToast('Profile updated successfully.');
          this.closeModal();
        },
        error: (error) => {
          console.error('Error updating profile:', error);
          this.isLoading = false;
          this.toastService.showErrorToast(error.message || 'Failed to update profile.');
        },
      });
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private refreshCurrentUser(userId: number): void {
    this.userService.getUser({ id: userId }).subscribe({
      next: (user) => {
        // Update localStorage with the key 'auth_user'
        localStorage.setItem('auth_user', JSON.stringify(user));
        this.authService.refreshCurrentUser(); // Sync AuthService state
      },
      error: (error) => {
        console.error('Failed to refresh user:', error);
      },
    });
  }

  closeModal(): void {
    this.close.emit();
    this.profileForm.reset();
  }

  
  

  private markAllFieldsAsTouched(): void {
    Object.keys(this.profileForm.controls).forEach((key) => {
      this.profileForm.get(key)?.markAsTouched();
    });
  }
}