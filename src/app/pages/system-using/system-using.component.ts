import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { SystemUsingService } from '../../services/services';
import { SystemUsingResponse, SystemUsingRequest } from '../../services/models';
import Swal from 'sweetalert2';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import { SystemUsingListComponent, PaginationData, SortData } from '../../components/system-using-list/system-using-list.component';
import { NavbarComponent } from "../../components/navbar/navbar.component";
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-system-using',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LoadingSpinnerComponent,
    SystemUsingListComponent,
    NavbarComponent
],
  templateUrl: './system-using.component.html',
  styleUrl: './system-using.component.scss'
})
export class SystemUsingComponent implements OnInit {
  private fb = inject(FormBuilder);
  private systemUsingService = inject(SystemUsingService);
  private location = inject(Location);
  private toastService = inject(ToastService);

  allSystemUsing = signal<SystemUsingResponse[]>([]);
  filteredSystemUsing = signal<SystemUsingResponse[]>([]);
  paginatedSystemUsing = signal<SystemUsingResponse[]>([]);

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingSystemUsing = signal<SystemUsingResponse | null>(null);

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

  systemUsingForm: FormGroup;

  constructor() {
    this.systemUsingForm = this.fb.group({
      name: ['', [Validators.required]]
    });
  }

  ngOnInit(): void {
    this.loadSystemUsing();
  }

  private showSuccessToast(message: string): void {
    Swal.fire({
      icon: 'success',
      title: 'Success!',
      text: message,
      timer: 2000,
      showConfirmButton: false,
      toast: true,
      timerProgressBar: true
    });
  }

  private showErrorToast(message: string): void {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: message,
      timer: 3000,
      showConfirmButton: false,
      toast: true,
      timerProgressBar: true
    });
  }

  loadSystemUsing(): void {
    this.isLoading.set(true);
    this.systemUsingService.getAllSystemUsing().subscribe({
      next: (systemUsing) => {
        this.allSystemUsing.set(systemUsing);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading system types:', error);
        this.isLoading.set(false);
        this.showErrorToast(error.message || 'Failed to load system types');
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
    let filtered = [...this.allSystemUsing()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(type => 
        type.systemUsingName?.toLowerCase().includes(query)
      );
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        const aValue = a.systemUsingName?.toLowerCase() || '';
        const bValue = b.systemUsingName?.toLowerCase() || '';
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredSystemUsing.set(filtered);

    const { currentPage, pageSize } = this.paginationData();
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);

    this.paginationData.update(data => ({
      ...data,
      totalItems,
      totalPages: totalPages || 1
    }));
    
    this.paginatedSystemUsing.set(paginated);
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingSystemUsing.set(null);
    this.systemUsingForm.reset();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingSystemUsing.set(null);
    this.systemUsingForm.reset();
  }

  onEditSystemUsing(systemUsing: SystemUsingResponse): void {
    this.editingSystemUsing.set(systemUsing);
    this.isFormVisible.set(true);
    this.systemUsingForm.patchValue({
      name: systemUsing.systemUsingName
    });
  }

  onDeleteSystemUsing(systemUsing: SystemUsingResponse): void {
    if (!systemUsing.id || !systemUsing.systemUsingName) return;

    this.toastService.showDeleteConfirmation(systemUsing.systemUsingName).then(confirmed => {
      if (confirmed && systemUsing.id) {
        this.deleteSystemUsing(systemUsing.id);
      }
    });
  }

  onSubmit(): void {
    if (this.systemUsingForm.valid) {
      const systemUsingRequest: SystemUsingRequest = {
        systemUsingName: this.systemUsingForm.value.name?.trim() || ''
      };

      if (this.editingSystemUsing()) {
        this.updateSystemUsing(systemUsingRequest);
      } else {
        this.createSystemUsing(systemUsingRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createSystemUsing(systemUsingRequest: SystemUsingRequest): void {
    this.systemUsingService.createSystemUsing({ body: systemUsingRequest }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.showErrorToast(response.errorMessage);
        } else {
          this.loadSystemUsing();
          this.hideForm();
          this.showSuccessToast('System type created successfully.');
        }
      },
      error: (error) => {
        console.error('Error creating system type:', error);
        this.showErrorToast(error.message || 'Failed to create system type');
      }
    });
  }

  private updateSystemUsing(systemUsingRequest: SystemUsingRequest): void {
    const editingSystemUsing = this.editingSystemUsing();
    if (!editingSystemUsing?.id) return;

    this.systemUsingService
      .patchSystemUsing({
        id: editingSystemUsing.id,
        body: systemUsingRequest
      })
      .subscribe({
        next: (response) => {
          if (response.errorMessage) {
            this.showErrorToast(response.errorMessage);
          } else {
            this.loadSystemUsing();
            this.hideForm();
            this.showSuccessToast('System type updated successfully.');
          }
        },
        error: (error) => {
          console.error('Error updating system type:', error);
          this.showErrorToast(error.message || 'Failed to update system type');
        }
      });
  }

  private deleteSystemUsing(id: number): void {
    this.systemUsingService.deleteSystemUsing({ id }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.showErrorToast(response.errorMessage);
        } else {
          this.loadSystemUsing();
          this.showSuccessToast('System type deleted successfully.');
        }
      },
      error: (error) => {
        console.error('Error deleting system type:', error);
        this.showErrorToast(error.message || 'Failed to delete system type');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.systemUsingForm.controls).forEach((key) => {
      this.systemUsingForm.get(key)?.markAsTouched();
    });
  }
}