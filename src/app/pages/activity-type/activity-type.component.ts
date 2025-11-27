import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { ActivityTypeService } from '../../services/services/activity-type.service';
import { ActivityTypeResponse, ActivityTypeRequest } from '../../services/models';
import Swal from 'sweetalert2';
import { LoadingSpinnerComponent } from "../../components/loading-spinner/loading-spinner.component";
import { ActivityTypeListComponent, PaginationData, SortData } from '../../components/activity-type-list/activity-type-list.component';
import { NavbarComponent } from "../../components/navbar/navbar.component";
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-activity-type',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ActivityTypeListComponent,
    LoadingSpinnerComponent,
    NavbarComponent
],
  templateUrl: './activity-type.component.html',
  styleUrl: './activity-type.component.scss',
})
export class ActivityTypeComponent implements OnInit {
  private fb = inject(FormBuilder);
  private activityTypeService = inject(ActivityTypeService);
  private location = inject(Location);
  private toastService = inject(ToastService);

  allActivityTypes = signal<ActivityTypeResponse[]>([]);
  filteredActivityTypes = signal<ActivityTypeResponse[]>([]);
  paginatedActivityTypes = signal<ActivityTypeResponse[]>([]);

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingActivityType = signal<ActivityTypeResponse | null>(null);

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

  activityTypeForm: FormGroup;

  constructor() {
    this.activityTypeForm = this.fb.group({
      name: ['', [Validators.required]],
      description: ['', [Validators.required]],
    });
  }

  ngOnInit(): void {
    this.loadActivityTypes();
  }


  loadActivityTypes(): void {
    this.isLoading.set(true);
    this.activityTypeService.getAllActivityType().subscribe({
      next: (activityTypes) => {
        this.allActivityTypes.set(activityTypes);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading activity types:', error);
        this.isLoading.set(false);
        this.toastService.showErrorToast(error.message || 'Failed to load activity types');
      },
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
    let filtered = [...this.allActivityTypes()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(type => 
        type.name?.toLowerCase().includes(query) ||
        type.description?.toLowerCase().includes(query)
      );
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        let aValue = '';
        let bValue = '';

        if (field === 'name') {
          aValue = a.name?.toLowerCase() || '';
          bValue = b.name?.toLowerCase() || '';
        } else if (field === 'description') {
          aValue = a.description?.toLowerCase() || '';
          bValue = b.description?.toLowerCase() || '';
        }

        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredActivityTypes.set(filtered);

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
    
    this.paginatedActivityTypes.set(paginated);
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingActivityType.set(null);
    this.activityTypeForm.reset();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingActivityType.set(null);
    this.activityTypeForm.reset();
  }

  onEditActivityType(activityType: ActivityTypeResponse): void {
    this.editingActivityType.set(activityType);
    this.isFormVisible.set(true);
    this.activityTypeForm.patchValue({
      name: activityType.name,
      description: activityType.description,
    });
  }

  onDeleteActivityType(activityType: ActivityTypeResponse): void {
    if (!activityType.id || !activityType.name) return;
  
    this.toastService.showDeleteConfirmation(activityType.name).then(confirmed => {
      if (confirmed) {
        this.deleteActivityType(activityType.id!);
      }
    });
  }
  

  onSubmit(): void {
    if (this.activityTypeForm.valid) {
      const activityTypeRequest: ActivityTypeRequest = {
        name: this.activityTypeForm.value.name?.trim() || '',
        description: this.activityTypeForm.value.description?.trim() || '',
      };

      if (this.editingActivityType()) {
        this.updateActivityType(activityTypeRequest);
      } else {
        this.createActivityType(activityTypeRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createActivityType(activityTypeRequest: ActivityTypeRequest): void {
  this.activityTypeService.createActivityType({ body: activityTypeRequest }).subscribe({
    next: (response) => {
      if (response.errorMessage) {
        this.toastService.showErrorToast(response.errorMessage);
      } else {
        this.loadActivityTypes();
        this.hideForm();
        this.toastService.showSuccessToast('Activity type created successfully.');
      }
    },
    error: (error) => {
      console.error('Unexpected error:', error);
      this.toastService.showErrorToast('An unexpected error occurred.');
    },
  });
}


  private updateActivityType(activityTypeRequest: ActivityTypeRequest): void {
  const editingActivityType = this.editingActivityType();
  if (!editingActivityType?.id) return;

  this.activityTypeService.patchActivityType({
    id: editingActivityType.id,
    body: activityTypeRequest,
  }).subscribe({
    next: (response) => {
      if (response.errorMessage) {
        this.toastService.showErrorToast(response.errorMessage);
      } else {
        this.loadActivityTypes();
        this.hideForm();
        this.toastService.showSuccessToast('Activity type updated successfully.');
      }
    },
    error: (error) => {
      console.error('Unexpected error:', error);
      this.toastService.showErrorToast('An unexpected error occurred.');
    },
  });
}


  private deleteActivityType(id: number): void {
  this.activityTypeService.deleteActivityType({ id }).subscribe({
    next: (response) => {
      if (response.errorMessage) {
        this.toastService.showErrorToast(response.errorMessage);
      } else {
        this.loadActivityTypes();
        this.toastService.showSuccessToast('Activity type deleted successfully.');
      }
    },
    error: (error) => {
      console.error('Unexpected error:', error);
      this.toastService.showErrorToast('An unexpected error occurred.');
    },
  });
}


  private markAllFieldsAsTouched(): void {
    Object.keys(this.activityTypeForm.controls).forEach((key) => {
      this.activityTypeForm.get(key)?.markAsTouched();
    });
  }
}