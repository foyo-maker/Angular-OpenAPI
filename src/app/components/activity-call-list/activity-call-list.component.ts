import { Component, EventEmitter, Input, Output, signal, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivityCallResponse, CompanyResponse, UserResponse } from '../../services/models';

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
  selector: 'app-activity-call-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './activity-call-list.component.html',
  styleUrl: './activity-call-list.component.scss'
})
export class ActivityCallListComponent implements OnChanges {
  @Input() activityCalls: ActivityCallResponse[] = [];
  @Input() activityTypes: { [id: number]: string } = {};
  @Input() companies: { [id: number]: string } = {};
  @Input() companyList: CompanyResponse[] = [];
  @Input() systems: { [id: number]: string } = {};
  @Input() users: UserResponse[] = [];
  @Input() searchQuery: string = '';
  @Input() isLoading: boolean = false;
  @Input() showActions: boolean = true;
  @Input() showViewAction: boolean = false; 
  @Input() showEditAction: boolean = false; 
  @Input() showDeleteAction: boolean = false;
  @Input() showNotes: boolean = false;
  @Output() editCall = new EventEmitter<ActivityCallResponse>();
  @Output() deleteCall = new EventEmitter<ActivityCallResponse>();
  @Output() detailsCall = new EventEmitter<ActivityCallResponse>();

  filteredActivityCalls = signal<ActivityCallResponse[]>([]);
  paginatedActivityCalls = signal<ActivityCallResponse[]>([]);
  paginationData = signal<PaginationData>({
    currentPage: 1,
    totalPages: 1,
    pageSize: 8,
    totalItems: 0
  });
  sortData = signal<SortData>({
    field: 'callDate',
    direction: 'desc'
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['activityCalls'] ||
      changes['searchQuery'] ||
      changes['activityTypes'] ||
      changes['companies'] ||
      changes['companyList'] ||
      changes['systems'] ||
      changes['users']
    ) {
      console.log('Unique createdBy IDs:', [...new Set(this.activityCalls.map(call => call.createdBy))]);
      console.log('Available users:', this.users);
      this.applyFiltersAndPagination();
    }
  }

  applyFiltersAndPagination(): void {
    let filtered = [...this.activityCalls];

    // Apply search filter
    if (this.searchQuery) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(call => {
        const company = this.companyList.find(c => c.id === call.companyID);
        return (
          (call.callDate ?? '').toLowerCase().includes(query) ||
          (call.typeID ? this.activityTypes[call.typeID] ?? '' : '').toLowerCase().includes(query) ||
          (call.companyID ? this.companies[call.companyID] ?? '' : '').toLowerCase().includes(query) ||
          (company?.systemUsingID ? this.systems[company.systemUsingID] ?? '' : '').toLowerCase().includes(query) ||
          (call.notes ?? '').toLowerCase().includes(query) ||
          (call.contactPerson ?? '').toLowerCase().includes(query) ||
          (this.getUserName(call.createdBy) ?? '').toLowerCase().includes(query)
        );
      });
      this.paginationData.update(data => ({ ...data, currentPage: 1 }));
    }
  

    // Apply sorting
    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        let aValue: string | number = '';
        let bValue: string | number = '';
        if (field === 'callDate') {
          aValue = a.callDate ?? '';
          bValue = b.callDate ?? '';
        } else if (field === 'companyID') {
          aValue = a.companyID ? this.companies[a.companyID] ?? '' : '';
          bValue = b.companyID ? this.companies[b.companyID] ?? '' : '';
        } else if (field === 'typeID') {
          aValue = a.typeID ? this.activityTypes[a.typeID] ?? '' : '';
          bValue = b.typeID ? this.activityTypes[b.typeID] ?? '' : '';
        } else if (field === 'systemUsingID') {
          const aCompany = this.companyList.find(c => c.id === a.companyID);
          const bCompany = this.companyList.find(c => c.id === b.companyID);
          aValue = aCompany?.systemUsingID ? this.systems[aCompany.systemUsingID] ?? '' : '';
          bValue = bCompany?.systemUsingID ? this.systems[bCompany.systemUsingID] ?? '' : '';
        } else if (field === 'contactPerson') {
          aValue = a.contactPerson ?? '';
          bValue = b.contactPerson ?? '';
        } else if (field === 'createdBy') {
          aValue = this.getUserName(a.createdBy) ?? '';
          bValue = this.getUserName(b.createdBy) ?? '';
        } else {
          aValue = (a[field as keyof ActivityCallResponse] ?? '').toString();
          bValue = (b[field as keyof ActivityCallResponse] ?? '').toString();
        }
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredActivityCalls.set(filtered);

    // Apply pagination
    const { currentPage, pageSize } = this.paginationData();
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;
    const paginated = filtered.slice(startIndex, startIndex + pageSize);

    this.paginationData.set({
      currentPage,
      pageSize,
      totalItems,
      totalPages
    });

    this.paginatedActivityCalls.set(paginated);
  }

  onSearchQueryChange(query: string): void {
    this.searchQuery = query;
    this.paginationData.update(data => ({ ...data, currentPage: 1 }));
  }

  sortBy(field: string): void {
    const currentField = this.sortData().field;
    const currentDirection = this.sortData().direction;
    this.sortData.set({
      field,
      direction: currentField === field && currentDirection === 'asc' ? 'desc' : 'asc'
    });
    this.paginationData.update(data => ({ ...data, currentPage: 1 }));
    this.applyFiltersAndPagination();
  }

  getSortIcon(field: string): string {
    if (this.sortData().field !== field) return 'fa-sort';
    return this.sortData().direction === 'asc' ? 'fa-sort-up' : 'fa-sort-down';
  }

  getAriaSort(field: string): string {
    if (this.sortData().field !== field) return 'none';
    return this.sortData().direction === 'asc' ? 'ascending' : 'descending';
  }

  getRowNumber(index: number): number {
    return (this.paginationData().currentPage - 1) * this.paginationData().pageSize + index + 1;
  }

  nextPage(): void {
    if (this.paginationData().currentPage < this.paginationData().totalPages) {
      this.paginationData.update(data => ({ ...data, currentPage: data.currentPage + 1 }));
      this.applyFiltersAndPagination();
    }
  }

  previousPage(): void {
    if (this.paginationData().currentPage > 1) {
      this.paginationData.update(data => ({ ...data, currentPage: data.currentPage - 1 }));
      this.applyFiltersAndPagination();
    }
  }

  goToPage(page: number | string): void {
    if (typeof page === 'number' && page >= 1 && page <= this.paginationData().totalPages) {
      this.paginationData.update(data => ({ ...data, currentPage: page }));
      this.applyFiltersAndPagination();
    }
  }

  onPageSizeChange(newPageSize: number): void {
    this.paginationData.update(data => ({ ...data, pageSize: newPageSize, currentPage: 1 }));
    this.applyFiltersAndPagination();
  }

  getPageNumbers(): (number | string)[] {
    const pages: (number | string)[] = [];
    const maxVisiblePages = 5;
    const { currentPage, totalPages } = this.paginationData();

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('...');
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('...');
        for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
        pages.push('...');
        pages.push(totalPages);
      }
    }

    return pages;
  }

  getCompanyName(companyID: number): string {
    return this.companies[companyID] ?? '-';
  }

  getSystemUsingName(companyID: number): string {
    const company = this.companyList.find(c => c.id === companyID);
    return company?.systemUsingID ? this.systems[company.systemUsingID] ?? '-' : '-';
  }

  getUserName(createdBy: number | null | undefined): string {
    if (!createdBy) return 'N/A';
    const user = this.users.find(u => u.id === createdBy);
    return user?.name ?? 'Deleted User';
  }

  onEdit(call: ActivityCallResponse): void {
    this.editCall.emit(call);
  }

  onDelete(call: ActivityCallResponse): void {
    this.deleteCall.emit(call);
  }
  onView(call: ActivityCallResponse): void {
    this.detailsCall.emit(call);
  }
}