import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { AreaService } from '../../services/services';
import { AreaResponse, AreaRequest } from '../../services/models';
import Swal from 'sweetalert2';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import { AreaListComponent, PaginationData, SortData } from '../../components/area-list/area-list.component';
import { NavbarComponent } from "../../components/navbar/navbar.component";
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-area',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LoadingSpinnerComponent,
    AreaListComponent,
    NavbarComponent
  ],
  templateUrl: './area.component.html',
  styleUrl: './area.component.scss'
})
export class AreaComponent implements OnInit {
  private fb = inject(FormBuilder);
  private areaService = inject(AreaService);
  private location = inject(Location);
  private toastService = inject(ToastService);

  allAreas = signal<AreaResponse[]>([]);
  filteredAreas = signal<AreaResponse[]>([]);
  paginatedAreas = signal<AreaResponse[]>([]);

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingArea = signal<AreaResponse | null>(null);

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

  areaForm: FormGroup;

  constructor() {
    this.areaForm = this.fb.group({
      state: ['', [Validators.required]]
    });
  }

  ngOnInit(): void {
    this.loadAreas();
  }



  loadAreas(): void {
    this.isLoading.set(true);
    this.areaService.getAllArea().subscribe({
      next: (areas) => {
        this.allAreas.set(areas);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading areas:', error);
        this.isLoading.set(false);
        this.toastService.showErrorToast(error.message || 'Failed to load areas');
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
    let filtered = [...this.allAreas()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(area => 
        area.state?.toLowerCase().includes(query)
      );
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        const aValue = a.state?.toLowerCase() || '';
        const bValue = b.state?.toLowerCase() || '';
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredAreas.set(filtered);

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
    
    this.paginatedAreas.set(paginated);
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingArea.set(null);
    this.areaForm.reset();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingArea.set(null);
    this.areaForm.reset();
  }

  onEditArea(area: AreaResponse): void {
    this.editingArea.set(area);
    this.isFormVisible.set(true);
    this.areaForm.patchValue({
      state: area.state
    });
  }

  onDeleteArea(area: AreaResponse): void {
    if (!area.id || !area.state) return;

    this.toastService.showDeleteConfirmation(area.state).then(confirmed => {
      if (confirmed && area.id) {
        this.deleteArea(area.id);
      }
    });
  }

  onSubmit(): void {
    if (this.areaForm.valid) {
      const areaRequest: AreaRequest = {
        state: this.areaForm.value.state?.trim() || ''
      };

      if (this.editingArea()) {
        this.updateArea(areaRequest);
      } else {
        this.createArea(areaRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createArea(areaRequest: AreaRequest): void {
    this.areaService.createArea({ body: areaRequest }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadAreas();
          this.hideForm();
          this.toastService.showSuccessToast('Area created successfully.');
        }
      },
      error: (error) => {
        console.error('Error creating area:', error);
        this.toastService.showErrorToast(error.message || 'Failed to create area');
      }
    });
  }

  private updateArea(areaRequest: AreaRequest): void {
    const editingArea = this.editingArea();
    if (!editingArea?.id) return;

    this.areaService
      .patchArea({
        id: editingArea.id,
        body: areaRequest
      })
      .subscribe({
        next: (response) => {
          if (response.errorMessage) {
            this.toastService.showErrorToast(response.errorMessage);
          } else {
            this.loadAreas();
            this.hideForm();
            this.toastService.showSuccessToast('Area updated successfully.');
          }
        },
        error: (error) => {
          console.error('Error updating area:', error);
          this.toastService.showErrorToast(error.message || 'Failed to update area');
        }
      });
  }

  private deleteArea(id: number): void {
    this.areaService.deleteArea({ id }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadAreas();
          this.toastService.showSuccessToast('Area deleted successfully.');
        }
      },
      error: (error) => {
        console.error('Error deleting area:', error);
        this.toastService.showErrorToast(error.message || 'Failed to delete area');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.areaForm.controls).forEach((key) => {
      this.areaForm.get(key)?.markAsTouched();
    });
  }
}