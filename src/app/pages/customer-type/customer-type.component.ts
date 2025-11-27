import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { CustomerTypeService } from '../../services/services';
import { CustomerTypeResponse, CustomerTypeRequest } from '../../services/models';
import Swal from 'sweetalert2';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import { CustomerTypeListComponent, PaginationData, SortData } from '../../components/customer-type-list/customer-type-list.component';
import { NavbarComponent } from "../../components/navbar/navbar.component";
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-customer-type',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    LoadingSpinnerComponent,
    CustomerTypeListComponent,
    NavbarComponent
  ],
  templateUrl: './customer-type.component.html',
  styleUrl: './customer-type.component.scss'
})
export class CustomerTypeComponent implements OnInit {
  private fb = inject(FormBuilder);
  private customerTypeService = inject(CustomerTypeService);
  private location = inject(Location);
  private toastService = inject(ToastService);

  allCustomerTypes = signal<CustomerTypeResponse[]>([]);
  filteredCustomerTypes = signal<CustomerTypeResponse[]>([]);
  paginatedCustomerTypes = signal<CustomerTypeResponse[]>([]);

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingCustomerType = signal<CustomerTypeResponse | null>(null);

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

  customerTypeForm: FormGroup;

  constructor() {
    this.customerTypeForm = this.fb.group({
      name: ['', [Validators.required]]
    });
  }

  ngOnInit(): void {
    this.loadCustomerTypes();
  }


  loadCustomerTypes(): void {
    this.isLoading.set(true);
    this.customerTypeService.getAllCustomerType().subscribe({
      next: (customerTypes) => {
        this.allCustomerTypes.set(customerTypes);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading customer types:', error);
        this.isLoading.set(false);
        this.toastService.showErrorToast(error.message || 'Failed to load customer types');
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
    let filtered = [...this.allCustomerTypes()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(type => 
        type.name?.toLowerCase().includes(query)
      );
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        const aValue = a.name?.toLowerCase() || '';
        const bValue = b.name?.toLowerCase() || '';
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredCustomerTypes.set(filtered);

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
    
    this.paginatedCustomerTypes.set(paginated);
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingCustomerType.set(null);
    this.customerTypeForm.reset();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingCustomerType.set(null);
    this.customerTypeForm.reset();
  }

  onEditCustomerType(customerType: CustomerTypeResponse): void {
    this.editingCustomerType.set(customerType);
    this.isFormVisible.set(true);
    this.customerTypeForm.patchValue({
      name: customerType.name
    });
  }

  onDeleteCustomerType(customerType: CustomerTypeResponse): void {
    if (!customerType.id || !customerType.name) return;

    this.toastService.showDeleteConfirmation(customerType.name).then(confirmed => {
      if (confirmed && customerType.id) {
        this.deleteCustomerType(customerType.id);
      }
    });
  }

  onSubmit(): void {
    if (this.customerTypeForm.valid) {
      const customerTypeRequest: CustomerTypeRequest = {
        name: this.customerTypeForm.value.name?.trim() || ''
      };

      if (this.editingCustomerType()) {
        this.updateCustomerType(customerTypeRequest);
      } else {
        this.createCustomerType(customerTypeRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createCustomerType(customerTypeRequest: CustomerTypeRequest): void {
    this.customerTypeService.createCustomerType({ body: customerTypeRequest }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadCustomerTypes();
          this.hideForm();
          this.toastService.showSuccessToast('Customer type created successfully.');
        }
      },
      error: (error) => {
        console.error('Error creating customer type:', error);
        this.toastService.showErrorToast(error.message || 'Failed to create customer type');
      }
    });
  }

  private updateCustomerType(customerTypeRequest: CustomerTypeRequest): void {
    const editingCustomerType = this.editingCustomerType();
    if (!editingCustomerType?.id) return;

    this.customerTypeService
      .patchCustomerType({
        id: editingCustomerType.id,
        body: customerTypeRequest
      })
      .subscribe({
        next: (response) => {
          if (response.errorMessage) {
            this.toastService.showErrorToast(response.errorMessage);
          } else {
            this.loadCustomerTypes();
            this.hideForm();
            this.toastService.showSuccessToast('Customer type updated successfully.');
          }
        },
        error: (error) => {
          console.error('Error updating customer type:', error);
          this.toastService.showErrorToast(error.message || 'Failed to update customer type');
        }
      });
  }

  private deleteCustomerType(id: number): void {
    this.customerTypeService.deleteCustomerType({ id }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadCustomerTypes();
          this.toastService.showSuccessToast('Customer type deleted successfully.');
        }
      },
      error: (error) => {
        console.error('Error deleting customer type:', error);
        this.toastService.showErrorToast(error.message || 'Failed to delete customer type');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.customerTypeForm.controls).forEach((key) => {
      this.customerTypeForm.get(key)?.markAsTouched();
    });
  }
}