import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivityTypeResponse } from '../../services/models';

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
  selector: 'app-activity-type-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activity-type-list.component.html',
  styleUrl: './activity-type-list.component.scss',
})
export class ActivityTypeListComponent {
  @Input() activityTypes: ActivityTypeResponse[] = [];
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

  @Output() editActivityType = new EventEmitter<ActivityTypeResponse>();
  @Output() deleteActivityType = new EventEmitter<ActivityTypeResponse>();
  @Output() sortChanged = new EventEmitter<SortData>();
  @Output() pageChanged = new EventEmitter<number>();
  @Output() pageSizeChanged = new EventEmitter<number>();

  currentSortField: string = '';
  currentSortDirection: 'asc' | 'desc' = 'asc';

  ngOnInit() {
    this.currentSortField = this.sortData.field;
    this.currentSortDirection = this.sortData.direction;
  }

  ngOnChanges() {
    this.currentSortField = this.sortData.field;
    this.currentSortDirection = this.sortData.direction;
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

  onEdit(activityType: ActivityTypeResponse): void {
    this.editActivityType.emit(activityType);
  }

  onDelete(activityType: ActivityTypeResponse): void {
    this.deleteActivityType.emit(activityType);
  }
}