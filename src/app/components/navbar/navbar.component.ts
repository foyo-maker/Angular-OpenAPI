import { Component, inject, HostListener, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ProfileModalComponent } from '../profile-modal/profile-modal.component';
import { UserResponse } from '../../services/models';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule, ProfileModalComponent],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})


export class NavbarComponent {
  authService = inject(AuthService);
  users = signal<UserResponse[]>([]);
  selectedUser = signal<number | null>(null);
  isDropdownOpen = false;
  showProfileModal = false;
  isAdmin = signal(false);
 
constructor() {
    // Initialize isAdmin based on the current user's role
    const currentUser = this.authService.currentUser();
    if (currentUser) {
      this.isAdmin.set(currentUser.role === 'Admin');
    }
  }
  
  toggleProfile(): void {
    this.showProfileModal = !this.showProfileModal;
  }

  closeProfile(): void {
    this.showProfileModal = false;
  }
  toggleDropdown(): void {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  closeDropdown(): void {
    this.isDropdownOpen = false;
  }

  logout(): void {
    this.authService.logout();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const dropdown = target.closest('.dropdown');
    if (!dropdown && this.isDropdownOpen) {
      this.closeDropdown();
    }
  }
}
