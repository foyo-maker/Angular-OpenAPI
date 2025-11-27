import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { UserService } from '../../services/services';
import { UserRequest, UserResponse } from '../../services/models';
import { UserListComponent, PaginationData, SortData } from '../../components/user-list/user-list.component';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import Swal from 'sweetalert2';
import { NavbarComponent } from "../../components/navbar/navbar.component";
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    UserListComponent,
    LoadingSpinnerComponent,
    NavbarComponent
],
  templateUrl: './user.component.html',
  styleUrl: './user.component.scss'
})
export class UserComponent implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private location = inject(Location);
private toastService = inject(ToastService);
  allUsers = signal<UserResponse[]>([]);
  filteredUsers = signal<UserResponse[]>([]);
  paginatedUsers = signal<UserResponse[]>([]);

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingUser = signal<UserResponse | null>(null);
  showPassword = false;
  searchQuery = '';

  paginationData = signal<PaginationData>({
    currentPage: 1,
    totalPages: 1,
    pageSize: 8,
    totalItems: 0
  });

  sortData = signal<SortData>({
    field: '',
    direction: 'asc'
  });

  userForm: FormGroup;

  constructor() {
    this.userForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      name: ['', [Validators.required, Validators.pattern(/^[a-zA-Z\s\-']+$/)]],
      password: ['']
    });
  }

  ngOnInit(): void {
    this.loadUsers();
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  loadUsers(): void {
    this.isLoading.set(true);
    this.userService.getAllUsers().subscribe({
      next: (users) => {
        this.allUsers.set(users);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.isLoading.set(false);
        this.toastService.showErrorToast(error.message || 'Failed to load users');
      }
    });
  }

  onSearch(): void {
    this.paginationData.update(data => ({ ...data, currentPage: 1 }));
    this.applyFiltersAndPagination();
  }

  goBack(): void {
    this.location.back();
  }

  onSortChanged(sortData: SortData): void {
    this.sortData.set(sortData);
    this.paginationData.update(data => ({ ...data, currentPage: 1 }));
    this.applyFiltersAndPagination();
  }

  onPageChanged(page: number): void {
    this.paginationData.update(data => ({ ...data, currentPage: page }));
    this.applyFiltersAndPagination();
  }

  onPageSizeChanged(pageSize: number): void {
    this.paginationData.update(data => ({ 
      ...data, 
      pageSize, 
      currentPage: 1 
    }));
    this.applyFiltersAndPagination();
  }

  private applyFiltersAndPagination(): void {
    let filtered = [...this.allUsers()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(user => 
        user.email?.toLowerCase()?.includes(query) ||
        user.name?.toLowerCase()?.includes(query)
      );
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        let aValue = (a[field as keyof UserResponse] ?? '').toString().toLowerCase();
        let bValue = (b[field as keyof UserResponse] ?? '').toString().toLowerCase();
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredUsers.set(filtered);

    const { currentPage, pageSize } = this.paginationData();
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);

    this.paginationData.update(data => ({
      ...data,
      totalItems,
      totalPages
    }));
    
    this.paginatedUsers.set(paginated);
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingUser.set(null);
    this.userForm.reset();
    this.userForm.get('password')?.setValidators([Validators.required]);
    this.userForm.get('password')?.updateValueAndValidity();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingUser.set(null);
    this.userForm.reset();
    this.userForm.get('password')?.clearValidators();
    this.userForm.get('password')?.updateValueAndValidity();
  }

  onEditUser(user: UserResponse): void {
    this.editingUser.set(user);
    this.isFormVisible.set(true);
    this.userForm.patchValue({
      email: user.email,
      name: user.name,
      password: ''
    });
    this.userForm.get('password')?.clearValidators();
    this.userForm.get('password')?.updateValueAndValidity();
  }

  onDeleteUser(user: UserResponse): void {
    if (!user.id || !user.name) return;

    this.toastService.showDeleteConfirmation(user.name).then(confirmed => {
      if (confirmed && user.id) {
        this.deleteUser(user.id);
      }
    });
  }

  onSubmit(): void {
    if (this.userForm.valid) {
      const userRequest: UserRequest = {
        email: this.userForm.value.email.trim(),
        name: this.userForm.value.name.trim(),
        password: this.userForm.value.password?.trim() || undefined
      };

      if (this.editingUser()) {
        this.updateUser(userRequest);
      } else {
        this.createUser(userRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createUser(userRequest: UserRequest): void {
  this.userService.createUser({ body: userRequest }).subscribe({
    next: (response) => {
      if (response.errorMessage) {
        this.toastService.showErrorToast(response.errorMessage);
      } else {
        this.loadUsers();
        this.hideForm();
        this.toastService.showSuccessToast('User created successfully.');
      }
    },
    error: (error) => {
      console.error('Error creating user:', error);
      this.toastService.showErrorToast(error.message || 'Failed to create user');
    }
  });
}

  private updateUser(userRequest: UserRequest): void {
    const editingUser = this.editingUser();
    if (!editingUser?.id) return;

    this.userService
      .patchUser({
        id: editingUser.id,
        body: {
          email: userRequest.email,
          name: userRequest.name,
          password: userRequest.password
        }
      })
      .subscribe({
        next: () => {
          this.loadUsers();
          this.hideForm();
          this.toastService.showSuccessToast('User updated successfully.');
        },
        error: (error) => {
          console.error('Error updating user:', error);
          this.toastService.showErrorToast(error.message || 'Failed to update user');
        }
      });
  }

  private deleteUser(id: number): void {
    this.userService.deleteUser({ id }).subscribe({
      next: () => {
        this.loadUsers();
        this.toastService.showSuccessToast('User deleted successfully.');
      },
      error: (error) => {
        console.error('Error deleting user:', error);
        this.toastService.showErrorToast(error.message || 'Failed to delete user');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.userForm.controls).forEach((key) => {
      this.userForm.get(key)?.markAsTouched();
    });
  }
}