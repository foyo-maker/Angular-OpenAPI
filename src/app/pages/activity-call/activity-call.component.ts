import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivityCallService } from '../../services/services/activity-call.service';
import { CompanyService } from '../../services/services/company.service';
import { ActivityTypeService } from '../../services/services/activity-type.service';
import { SystemUsingService } from '../../services/services/system-using.service';
import { UserService } from '../../services/services/user.service';
import {
  ActivityCallResponse,
  ActivityCallRequest,
  CompanyResponse,
  CompanyRequest,
  ActivityTypeResponse,
  ActivityTypeRequest,
  SystemUsingResponse,
  SystemUsingRequest,
  UserResponse
} from '../../services/models';
import Swal from 'sweetalert2';
import { ActivityCallListComponent, PaginationData, SortData } from '../../components/activity-call-list/activity-call-list.component';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-activity-call',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, ActivityCallListComponent, NavbarComponent],
  templateUrl: './activity-call.component.html',
  styleUrl: './activity-call.component.scss'
})
export class ActivityCallComponent implements OnInit {
  private activityCallService = inject(ActivityCallService);
  private companyService = inject(CompanyService);
  private activityTypeService = inject(ActivityTypeService);
  private systemUsingService = inject(SystemUsingService);
  private userService = inject(UserService);
  private fb = inject(FormBuilder);
  private location = inject(Location);
  private toastService = inject(ToastService);

  isLoading = signal(false);
  isFormVisible = signal(false);
  isActivityTypeFormVisible = signal(false);
  isSystemUsingFormVisible = signal(false);
  isCompanyFormVisible = signal(false);
  editingCall = signal<ActivityCallResponse | null>(null);
  activityCalls = signal<ActivityCallResponse[]>([]);
  activityTypes = signal<{ [id: number]: string }>({});
  activityTypeList = signal<ActivityTypeResponse[]>([]);
  companies = signal<{ [id: number]: string }>({});
  companyList = signal<CompanyResponse[]>([]);
  filteredCompanies = signal<CompanyResponse[]>([]);
  filteredActivityCalls = signal<ActivityCallResponse[]>([]);
  paginatedActivityCalls = signal<ActivityCallResponse[]>([]);
  systems = signal<{ [id: number]: string }>({});
  systemList = signal<SystemUsingResponse[]>([]);
  users = signal<UserResponse[]>([]);
  searchQuery = signal('');
  companyCallHistory = signal<ActivityCallResponse[]>([]);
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
  maxDate: string;

  activityCallForm: FormGroup;
  activityTypeForm: FormGroup;
  systemUsingForm: FormGroup;
  companyForm: FormGroup;
 
  constructor() {
    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
    this.maxDate = localToday.toISOString().split('T')[0];

    this.activityCallForm = this.fb.group({
      callDate: ['', [Validators.required]],
      typeID: ['', [Validators.required]],
      companyID: ['', [Validators.required]],
      companySearch: [''],
      telephone: [{ value: '', disabled: true }],
      contactPerson: [{ value: '', disabled: true }],
      email: [{ value: '', disabled: true }],
      systemUsingID: ['', [Validators.required]],
      systemUsingName: [{ value: '', disabled: true }],
      notes: ['']
    });

    this.activityTypeForm = this.fb.group({
      name: ['', [Validators.required]],
      description: ['', [Validators.maxLength(500)]]
    });

    this.systemUsingForm = this.fb.group({
      systemUsingName: ['', [Validators.required]]
    });

    this.companyForm = this.fb.group({
      companyName: ['', [Validators.required]],
      companyAddress: ['', [Validators.maxLength(500)]],
      companyTelephone: ['', [Validators.maxLength(50)]],
      contactPerson: ['', [Validators.maxLength(100)]],
      email: ['', [Validators.email, Validators.maxLength(100)]]
    });

    this.activityCallForm.get('companySearch')?.valueChanges.subscribe((value) => {
      this.filterCompanies({ target: { value } } as any);
      if (value) {
        const selectedCompany = this.companyList().find(c => (c.companyName ?? '').toLowerCase() === value.toLowerCase());
        if (selectedCompany) {
          this.activityCallForm.patchValue({
            companyID: selectedCompany.id,
            telephone: selectedCompany.companyTelephone || '',
            contactPerson: selectedCompany.contactPerson || '',
            email: selectedCompany.email || '',
            systemUsingID: selectedCompany.systemUsingID || '',
            systemUsingName: selectedCompany.systemUsingID ? this.systems()[selectedCompany.systemUsingID] || '' : ''
          });
          if (selectedCompany.id !== undefined) {
            this.loadCompanyCallHistory(selectedCompany.id);
          }
        }
      }
    });

    this.activityCallForm.get('companyID')?.valueChanges.subscribe((companyID) => {
      if (!companyID) {
        this.activityCallForm.patchValue({
          telephone: '',
          contactPerson: '',
          email: '',
          systemUsingID: '',
          systemUsingName: ''
        });
        this.companyCallHistory.set([]);
      }
    });
   
  }

  ngOnInit(): void {
    this.isLoading.set(true);
    Promise.all([
      this.loadActivityTypes(),
      this.loadCompanies(),
      this.loadSystemUsing(),
      this.loadUsers()
    ]).then(() => {
      this.loadActivityCalls();
      this.filteredCompanies.set(this.companyList());
      this.isLoading.set(false);
    }).catch(error => {
      console.error('Error loading lookups:', error);
      this.toastService.showErrorToast(error.message || 'Failed to load data');
      this.isLoading.set(false);
    });
  }
  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
    
    setTimeout(() => {
      if (this.searchQuery() === input.value) {
        this.paginationData.update(data => ({ ...data, currentPage: 1 }));
      }
    }, 300);
  }
  loadActivityCalls(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.isLoading.set(true);
      this.activityCallService.getAllActivityCall().subscribe({
        next: (response) => {
          console.log('Activity calls loaded:', response);
          console.log('Unique createdBy IDs:', [...new Set(response.map(call => call.createdBy))]);
          this.activityCalls.set(response || []);
          this.isLoading.set(false);
          resolve();
        },
        error: (error) => {
          console.error('Error loading activity calls:', error);
          this.isLoading.set(false);
          this.toastService.showErrorToast(error.message || 'Failed to load activity calls');
          reject(error);
        }
      });
    });
  }

  loadActivityTypes(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.activityTypeService.getAllActivityType().subscribe({
        next: (response) => {
          this.activityTypeList.set(response || []);
          const map = Object.fromEntries(response.map(t => [t.id, t.name]));
          this.activityTypes.set(map);
          resolve();
        },
        error: (error) => {
          console.error('Failed to load activity types:', error);
          this.toastService.showErrorToast(error.message || 'Failed to load activity types');
          this.activityTypeList.set([]);
          this.activityTypes.set({});
          reject(error);
        }
      });
    });
  }

  loadCompanies(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.companyService.getAllCompany().subscribe({
        next: (response) => {
          this.companyList.set(response || []);
          this.filteredCompanies.set(response || []);
          const map = Object.fromEntries(response.map(c => [c.id, c.companyName]));
          this.companies.set(map);
          resolve();
        },
        error: (error) => {
          console.error('Failed to load companies:', error);
          this.toastService.showErrorToast(error.message || 'Failed to load companies');
          this.companyList.set([]);
          this.filteredCompanies.set([]);
          this.companies.set({});
          reject(error);
        }
      });
    });
  }

  loadSystemUsing(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.systemUsingService.getAllSystemUsing().subscribe({
        next: (response) => {
          this.systemList.set(response || []);
          const map = Object.fromEntries(response.map(s => [s.id, s.systemUsingName]));
          this.systems.set(map);
          resolve();
        },
        error: (error) => {
          console.error('Failed to load systems:', error);
          this.toastService.showErrorToast(error.message || 'Failed to load system types');
          this.systemList.set([]);
          this.systems.set({});
          reject(error);
        }
      });
    });
  }

  loadUsers(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.userService.getAllUsers().subscribe({
        next: (response) => {
          console.log('Users loaded:', response);
          this.users.set(response || []);
          resolve();
        },
        error: (error) => {
          console.error('Failed to load users:', error);
          this.toastService.showErrorToast(error.message || 'Failed to load users');
          this.users.set([]);
          reject(error);
        }
      });
    });
  }

  filterCompanies(event: Event): void {
    const input = (event.target as HTMLInputElement).value.toLowerCase();
    const filtered = this.companyList().filter(company =>
      (company.companyName ?? '').toLowerCase().includes(input)
    );
    this.filteredCompanies.set(filtered);
  }

  loadCompanyCallHistory(companyID: number): void {
    this.activityCallService.getAllActivityCall().subscribe({
      next: (response) => {
        const history = response.filter(call => call.companyID === companyID);
        this.companyCallHistory.set(history);
      },
      error: (error) => {
        console.error('Error loading company call history:', error);
        const message = error?.error?.message || error.message || 'Failed to load call history';
        this.toastService.showErrorToast(message);
      }
    });
  }

  goBack(): void {
    this.location.back();
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingCall.set(null);
    this.activityCallForm.reset({
      callDate: this.maxDate
    });
    this.filteredCompanies.set(this.companyList());
    this.companyCallHistory.set([]);
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingCall.set(null);
    this.activityCallForm.reset();
    this.filteredCompanies.set(this.companyList());
    this.companyCallHistory.set([]);
  }

  showActivityTypeForm(): void {
    this.isActivityTypeFormVisible.set(true);
    this.activityTypeForm.reset();
  }

  hideActivityTypeForm(): void {
    this.isActivityTypeFormVisible.set(false);
    this.activityTypeForm.reset();
  }

  showSystemUsingForm(): void {
    this.isSystemUsingFormVisible.set(true);
    this.systemUsingForm.reset();
  }

  hideSystemUsingForm(): void {
    this.isSystemUsingFormVisible.set(false);
    this.systemUsingForm.reset();
  }

  showCompanyForm(): void {
    this.isCompanyFormVisible.set(true);
    this.companyForm.reset();
  }

  hideCompanyForm(): void {
    this.isCompanyFormVisible.set(false);
    this.companyForm.reset();
  }

  onEdit(call: ActivityCallResponse): void {
    this.editingCall.set(call);
    this.isFormVisible.set(true);
    const company = this.companyList().find(c => c.id === call.companyID);

    // Ensure callDate is interpreted as a local date
    let callDate = '';
    if (call.callDate) {
      const date = new Date(call.callDate);
      const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
      callDate = localDate.toISOString().split('T')[0];
    }

    this.activityCallForm.patchValue({
      callDate: callDate,
      typeID: call.typeID || '',
      companyID: call.companyID || '',
      companySearch: company?.companyName || '',
      telephone: company?.companyTelephone || '',
      contactPerson: company?.contactPerson || '',
      email: company?.email || '',
      systemUsingID: company?.systemUsingID || '',
      systemUsingName: company?.systemUsingID ? this.systems()[company.systemUsingID] || '' : '',
      notes: call.notes || ''
    });

    if (call.companyID) {
      this.loadCompanyCallHistory(call.companyID);
    }
    this.filteredCompanies.set(this.companyList());
  }

  onDelete(call: ActivityCallResponse): void {
    if (!call.id) return;

    Swal.fire({
      title: 'Are you sure?',
      text: 'Do you want to delete this activity call?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        this.activityCallService.deleteActivityCall({ id: call.id! }).subscribe({
          next: () => {
            this.loadActivityCalls();
            this.toastService.showSuccessToast('Activity call deleted successfully.');
          },
          error: (error) => {
            console.error('Error deleting activity call:', error);
            const message = error?.error?.message || error.message || 'Failed to delete activity call';
            this.toastService.showErrorToast(message);
          }
        });
      }
    });
  }

  onSubmit(): void {
    if (this.activityCallForm.valid) {
      // Convert callDate to UTC
      const localDate = new Date(this.activityCallForm.value.callDate);
      const utcDate = new Date(localDate.getTime() + localDate.getTimezoneOffset() * 60000);

      const activityCallRequest: ActivityCallRequest = {
        callDate: this.activityCallForm.value.callDate,
        typeID: Number(this.activityCallForm.value.typeID),
        companyID: Number(this.activityCallForm.value.companyID),
        contactPerson: this.activityCallForm.value.contactPerson?.trim() || '',
        notes: this.activityCallForm.value.notes?.trim() || ''
      };

      if (this.editingCall()) {
        this.updateActivityCall(activityCallRequest);
      } else {
        this.createActivityCall(activityCallRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }


  private createActivityCall(activityCallRequest: ActivityCallRequest): void {
    this.activityCallService.createActivityCall({ body: activityCallRequest }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadActivityCalls();
          this.hideForm();
          this.toastService.showSuccessToast('Activity call created successfully.');
        }
      },
      error: (error) => {
        console.error('Unexpected error:', error);
        this.toastService.showErrorToast(error.message || 'Failed to create activity call');
      }
    });
  }

  private updateActivityCall(activityCallRequest: ActivityCallRequest): void {
    const editingCall = this.editingCall();
    if (!editingCall?.id) return;

    this.activityCallService.patchActivityCall({
      id: editingCall.id,
      body: activityCallRequest
    }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.toastService.showErrorToast(response.errorMessage);
        } else {
          this.loadActivityCalls();
          this.hideForm();
          this.toastService.showSuccessToast('Activity call updated successfully.');
        }
      },
      error: (error) => {
        console.error('Unexpected error:', error);
        this.toastService.showErrorToast(error.message || 'Failed to update activity call');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.activityCallForm.controls).forEach((key) => {
      this.activityCallForm.get(key)?.markAsTouched();
    });
  }

}