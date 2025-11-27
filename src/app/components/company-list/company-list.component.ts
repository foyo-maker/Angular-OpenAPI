import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AreaResponse, CompanyResponse, CustomerTypeResponse, SystemUsingResponse } from '../../services/models';
import { SystemUsingService } from '../../services/services/system-using.service';
import { inject } from '@angular/core';
import { AreaService, CustomerTypeService } from '../../services/services';
import { AuthService } from '../../core/services/auth.service';
export interface PaginationData {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
}

export interface SortData {
  field: string;
  direction: 'asc' | 'desc';
}

@Component({
  selector: 'app-company-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './company-list.component.html',
  styleUrl: './company-list.component.scss'
})
export class CompanyListComponent implements OnChanges {
  private systemUsingService = inject(SystemUsingService);
  private areaService = inject(AreaService);
  private customerTypeService = inject(CustomerTypeService);
  private authService = inject(AuthService); 
  @Input() companies: CompanyResponse[] = [];
  @Input() loading = false;
  @Input() paginationData: PaginationData = {
    currentPage: 1,
    totalPages: 1,
    pageSize: 8,
    totalItems: 0
  };
  @Input() sortData: SortData = {
    field: '',
    direction: 'asc'
  };

  @Output() editCompany = new EventEmitter<CompanyResponse>();
  @Output() deleteCompany = new EventEmitter<CompanyResponse>();
  @Output() sortChanged = new EventEmitter<SortData>();
  @Output() pageChanged = new EventEmitter<number>();
  @Output() pageSizeChanged = new EventEmitter<number>();

  currentSortField: string = '';
  currentSortDirection: 'asc' | 'desc' = 'asc';
  systemTypes: SystemUsingResponse[] = [];
  area: AreaResponse[] = [];
  customerType: CustomerTypeResponse[] = [];
  constructor() {
    this.loadSystemTypes();
    this.loadArea();
    this.loadCustomerType();
    
  }
  
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['sortData']) {
      this.currentSortField = this.sortData.field;
      this.currentSortDirection = this.sortData.direction;
    }
  }
  isAdmin(): boolean {
    const currentUser = this.authService.currentUser();
    return currentUser ? currentUser.role === 'Admin' : false;
  }
  loadSystemTypes(): void {
    this.systemUsingService.getAllSystemUsing().subscribe({
      next: (systemTypes) => {
        this.systemTypes = systemTypes;
      },
      error: (error) => {
        console.error('Error loading system types:', error);
        this.systemTypes = [];
        this.showErrorToast(error.message || 'Failed to load system types');
      }
    });
  }
  loadCustomerType(): void {
    this.customerTypeService.getAllCustomerType().subscribe({
      next: (customerTypes) => {
        this.customerType = customerTypes;
      },
      error: (error) => {
        console.error('Error loading customer types:', error);
        this.customerType = [];
        this.showErrorToast(error.message || 'Failed to load customer types');
      }
    });
  }
  loadArea(): void {
    this.areaService.getAllArea().subscribe({
      next: (area) => {
        this.area = area;
      },
      error: (error) => {
        console.error('Error loading area:', error);
        this.area = [];
        this.showErrorToast(error.message || 'Failed to load area data');
      }
    });
  }
  private showErrorToast(message: string): void {
    import('sweetalert2').then(Swal => {
      Swal.default.fire({
        icon: 'error',
        title: 'Error',
        text: message,
        timer: 3000,
        showConfirmButton: false,
        toast: true,
        timerProgressBar: true
      });
    });
  }
  getCustomerTypeName(customerTypeId: number | null): string {
    const customerType = this.customerType.find(ct => ct.id === customerTypeId);
    return customerType?.name ?? 'N/A';
  }

  getAreaState(areaId: number | null): string {
    const area = this.area.find(a => a.id === areaId);
    return area && area.state ? area.state : 'N/A';
  }

  getSystemName(systemUsingID?: number): string {
    if (!systemUsingID) return '-';
    const system = this.systemTypes.find(s => s.id === systemUsingID);
    return system?.systemUsingName || 'Unknown';
  }

  getRowNumber(index: number): number {
    return (this.paginationData.currentPage - 1) * this.paginationData.pageSize + index + 1;
  }

  sortBy(field: string): void {
    if (this.currentSortField === field) {
      this.currentSortDirection = this.currentSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.currentSortField = field;
      this.currentSortDirection = 'asc';
    }

    this.sortChanged.emit({
      field: this.currentSortField,
      direction: this.currentSortDirection
    });
  }

  getSortIcon(field: string): string {
    if (this.currentSortField !== field) {
      return 'fa-sort';
    }
    return this.currentSortDirection === 'asc' ? 'fa-sort-up' : 'fa-sort-down';
  }

  getAriaSort(field: string): string {
    if (this.currentSortField !== field) {
      return 'none';
    }
    return this.currentSortDirection === 'asc' ? 'ascending' : 'descending';
  }

  nextPage(): void {
    if (this.paginationData.currentPage < this.paginationData.totalPages) {
      this.pageChanged.emit(this.paginationData.currentPage + 1);
    }
  }

  previousPage(): void {
    if (this.paginationData.currentPage > 1) {
      this.pageChanged.emit(this.paginationData.currentPage - 1);
    }
  }

  goToPage(page: number | string): void {
    if (typeof page === 'number' && page >= 1 && page <= this.paginationData.totalPages) {
      this.pageChanged.emit(page);
    }
  }

  onPageSizeChange(newPageSize: number): void {
    this.pageSizeChanged.emit(newPageSize);
  }

  getPageNumbers(): (number | string)[] {
    const pages: (number | string)[] = [];
    const maxVisiblePages = 5;
    const { currentPage, totalPages } = this.paginationData;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) {
          pages.push(i);
        }
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  }

  onEdit(company: CompanyResponse): void {
    this.editCompany.emit(company);
  }

  onDelete(company: CompanyResponse): void {
    this.deleteCompany.emit(company);
  }
}