import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { CompanyService } from '../../services/services/company.service';
import { SystemUsingService } from '../../services/services/system-using.service';
import { CompanyResponse, CompanyRequest, SystemUsingResponse, CustomerTypeResponse, AreaResponse } from '../../services/models';
import { CompanyListComponent, PaginationData, SortData } from '../../components/company-list/company-list.component';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import Swal from 'sweetalert2';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { AreaService, CustomerTypeService } from '../../services/services';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';

interface CompanySuggestion {
  company: CompanyResponse;
  matchedField: string;
  matchedValue: string;
}

@Component({
  selector: 'app-company',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    CompanyListComponent,
    LoadingSpinnerComponent,
    NavbarComponent
  ],
  templateUrl: './company.component.html',
  styleUrl: './company.component.scss'
})
export class CompanyComponent implements OnInit {
  private fb = inject(FormBuilder);
  private companyService = inject(CompanyService);
  private systemUsingService = inject(SystemUsingService);
  private customerTypeService = inject(CustomerTypeService);
  private areaService = inject(AreaService);
  private location = inject(Location);
  private toastService = inject(ToastService);

  allCompanies = signal<CompanyResponse[]>([]);
  filteredCompanies = signal<CompanyResponse[]>([]);
  paginatedCompanies = signal<CompanyResponse[]>([]);
  systemTypes = signal<SystemUsingResponse[]>([]);
  customerTypes = signal<CustomerTypeResponse[]>([]);
  areas = signal<AreaResponse[]>([]);

  // Auto-suggestion signals
  companySuggestions = signal<CompanySuggestion[]>([]);
  showSuggestions = signal(false);
  currentSuggestionField = signal<string>('');

  // Debounce subject for input changes
  private suggestionSubject = new Subject<{ field: string, value: string }>();

  isLoading = signal(false);
  isFormVisible = signal(false);
  editingCompany = signal<CompanyResponse | null>(null);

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

  companyForm: FormGroup;

  constructor() {
    this.companyForm = this.fb.group({
      companyName: ['', [Validators.required]],
      companyAddress: ['', [Validators.maxLength(500)]],
      companyTelephone: ['', [
        Validators.maxLength(20),
        Validators.pattern(/^\d{7,20}$/)
      ]],
      contactPerson: ['', [Validators.maxLength(100)]],
      email: ['', [
        Validators.email,
        Validators.maxLength(100)
      ]],
      systemUsingId: [''],
      customerTypeId: [''],
      areaId: ['']
    });

    // Setup debounced suggestion search
    this.suggestionSubject.pipe(
      debounceTime(300),
      distinctUntilChanged((prev, curr) => prev.field === curr.field && prev.value === curr.value)
    ).subscribe(({ field, value }) => {
      this.searchSuggestions(field, value);
    });
  }

  ngOnInit(): void {
    this.loadCompanies();
    this.loadSystemTypes();
    this.loadCustomerTypes();
    this.loadAreas();
    this.setupFormValueChanges();
  }

  private setupFormValueChanges(): void {
    // Watch for changes in form fields that should trigger suggestions
    const watchFields = ['companyName', 'companyAddress', 'companyTelephone', 'contactPerson', 'email'];

    watchFields.forEach(field => {
      this.companyForm.get(field)?.valueChanges.subscribe(value => {
        if (value && value.trim().length > 2 && !this.editingCompany()) {
          this.suggestionSubject.next({ field, value: value.trim() });
        } else {
          this.hideSuggestions();
        }
      });
    });
  }

  private searchSuggestions(field: string, value: string): void {
    const query = value.toLowerCase();
    const suggestions: CompanySuggestion[] = [];

    this.allCompanies().forEach(company => {
      let isMatch = false;
      let matchedValue = '';

      switch (field) {
        case 'companyName':
          if (company.companyName?.toLowerCase().includes(query)) {
            isMatch = true;
            matchedValue = company.companyName;
          }
          break;
        case 'companyAddress':
          if (company.companyAddress?.toLowerCase().includes(query)) {
            isMatch = true;
            matchedValue = company.companyAddress;
          }
          break;
        case 'companyTelephone':
          if (company.companyTelephone?.toLowerCase().includes(query)) {
            isMatch = true;
            matchedValue = company.companyTelephone;
          }
          break;
        case 'contactPerson':
          if (company.contactPerson?.toLowerCase().includes(query)) {
            isMatch = true;
            matchedValue = company.contactPerson;
          }
          break;
        case 'email':
          if (company.email?.toLowerCase().includes(query)) {
            isMatch = true;
            matchedValue = company.email;
          }
          break;
      }

      if (isMatch) {
        suggestions.push({
          company,
          matchedField: field,
          matchedValue
        });
      }
    });

    if (suggestions.length > 0) {
      this.companySuggestions.set(suggestions.slice(0, 5)); // Limit to 5 suggestions
      this.currentSuggestionField.set(field);
      this.showSuggestions.set(true);
    } else {
      this.hideSuggestions();
    }
  }

  onSuggestionClick(suggestion: CompanySuggestion): void {
    // Show confirmation dialog
    Swal.fire({
      title: 'Use Existing Company Data?',
      html: `
        <div style="text-align: left; margin: 20px 0;">
          <p><strong>Company:</strong> ${suggestion.company.companyName || 'N/A'}</p>
          <p><strong>Address:</strong> ${suggestion.company.companyAddress || 'N/A'}</p>
          <p><strong>Telephone:</strong> ${suggestion.company.companyTelephone || 'N/A'}</p>
          <p><strong>Contact:</strong> ${suggestion.company.contactPerson || 'N/A'}</p>
          <p><strong>Email:</strong> ${suggestion.company.email || 'N/A'}</p>
        </div>
        <p style="color: #666; font-size: 14px;">Do you want to pre-fill the form with this company's data?</p>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, use this data',
      cancelButtonText: 'No, continue typing'
    }).then((result) => {
      if (result.isConfirmed) {
        this.prefillFormWithSuggestion(suggestion.company);
      }
    });

    this.hideSuggestions();
  }

  private prefillFormWithSuggestion(company: CompanyResponse): void {
    this.companyForm.patchValue({
      companyName: company.companyName || '',
      companyAddress: company.companyAddress || '',
      companyTelephone: company.companyTelephone || '',
      contactPerson: company.contactPerson || '',
      email: company.email || '',
      systemUsingId: company.systemUsingID || '',
      customerTypeId: company.customerTypeID || '',
      areaId: company.areaID || ''
    });
  }

  hideSuggestions(): void {
    this.showSuggestions.set(false);
    this.companySuggestions.set([]);
    this.currentSuggestionField.set('');
  }

  onInputFocus(field: string): void {
    const value = this.companyForm.get(field)?.value;
    if (value && value.trim().length > 2 && !this.editingCompany()) {
      this.suggestionSubject.next({ field, value: value.trim() });
    }
  }

  onInputBlur(): void {
    // Delay hiding suggestions to allow for click events
    setTimeout(() => {
      this.hideSuggestions();
    }, 200);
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

  loadCompanies(): void {
    this.isLoading.set(true);
    this.companyService.getAllCompany().subscribe({
      next: (companies) => {
        this.allCompanies.set(companies);
        this.applyFiltersAndPagination();
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading companies:', error);
        this.isLoading.set(false);
        this.showErrorToast(error.message || 'Failed to load companies');
      }
    });
  }

  loadSystemTypes(): void {
    this.systemUsingService.getAllSystemUsing().subscribe({
      next: (systemTypes) => {
        this.systemTypes.set(systemTypes);
      },
      error: (error) => {
        console.error('Error loading system types:', error);
        this.showErrorToast(error.message || 'Failed to load system types');
        this.systemTypes.set([]);
      }
    });
  }

  loadCustomerTypes(): void {
    this.customerTypeService.getAllCustomerType().subscribe({
      next: (customerTypes) => {
        this.customerTypes.set(customerTypes);
      },
      error: (error) => {
        console.error('Error loading customer types:', error);
        this.showErrorToast(error.message || 'Failed to load customer types');
        this.customerTypes.set([]);
      }
    });
  }

  loadAreas(): void {
    this.areaService.getAllArea().subscribe({
      next: (areas) => {
        this.areas.set(areas);
      },
      error: (error) => {
        console.error('Error loading areas:', error);
        this.showErrorToast(error.message || 'Failed to load areas');
        this.areas.set([]);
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
    let filtered = [...this.allCompanies()];

    if (this.searchQuery.trim()) {
      const query = this.searchQuery.trim().toLowerCase();
      filtered = filtered.filter(company => {
        const companyNameMatch = company.companyName?.toLowerCase().includes(query) ?? false;
        const companyAddressMatch = company.companyAddress?.toLowerCase().includes(query) ?? false;
        const companyTelephoneMatch = company.companyTelephone?.toLowerCase().includes(query) ?? false;
        const contactPersonMatch = company.contactPerson?.toLowerCase().includes(query) ?? false;
        const emailMatch = company.email?.toLowerCase().includes(query) ?? false;

        let customerTypeMatch = false;
        if (company.customerTypeID) {
          const customerTypeId = typeof company.customerTypeID === 'string'
            ? parseInt(company.customerTypeID, 10)
            : company.customerTypeID;
          const customerTypeName = this.getCustomerTypeName(customerTypeId);
          customerTypeMatch = customerTypeName?.toLowerCase().includes(query) ?? false;
        }

        let areaMatch = false;
        if (company.areaID) {
          const areaId = typeof company.areaID === 'string'
            ? parseInt(company.areaID, 10)
            : company.areaID;
          const areaState = this.getAreaState(areaId);
          areaMatch = areaState?.toLowerCase().includes(query) ?? false;
        }

        let systemUsingMatch = false;
        if (company.systemUsingID) {
          const systemUsingId = typeof company.systemUsingID === 'string'
            ? parseInt(company.systemUsingID, 10)
            : company.systemUsingID;
          const systemUsingName = this.getSystemUsingName(systemUsingId);
          systemUsingMatch = systemUsingName?.toLowerCase().includes(query) ?? false;
        }

        return companyNameMatch ||
          companyAddressMatch ||
          companyTelephoneMatch ||
          contactPersonMatch ||
          emailMatch ||
          customerTypeMatch ||
          areaMatch ||
          systemUsingMatch;
      });
    }

    const { field, direction } = this.sortData();
    if (field) {
      filtered.sort((a, b) => {
        let aValue: string;
        let bValue: string;
        if (field === 'customerType') {
          const aCustomerTypeId = typeof a.customerTypeID === 'string'
            ? parseInt(a.customerTypeID, 10)
            : a.customerTypeID;
          const bCustomerTypeId = typeof b.customerTypeID === 'string'
            ? parseInt(b.customerTypeID, 10)
            : b.customerTypeID;
          aValue = this.getCustomerTypeName(aCustomerTypeId) ?? '';
          bValue = this.getCustomerTypeName(bCustomerTypeId) ?? '';
        } else if (field === 'area') {
          const aAreaId = typeof a.areaID === 'string'
            ? parseInt(a.areaID, 10)
            : a.areaID;
          const bAreaId = typeof b.areaID === 'string'
            ? parseInt(b.areaID, 10)
            : b.areaID;
          aValue = this.getAreaState(aAreaId) ?? '';
          bValue = this.getAreaState(bAreaId) ?? '';
        } else {
          aValue = (a[field as keyof CompanyResponse] ?? '').toString().toLowerCase();
          bValue = (b[field as keyof CompanyResponse] ?? '').toString().toLowerCase();
        }
        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    this.filteredCompanies.set(filtered);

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

    this.paginatedCompanies.set(paginated);
  }

  private getCustomerTypeName(customerTypeId: number | null | undefined): string | null {
    if (!customerTypeId) return null;
    const customerType = this.customerTypes().find(ct => ct.id === customerTypeId);
    return customerType?.name ?? null;
  }

  private getAreaState(areaId: number | null | undefined): string | null {
    if (!areaId) return null;
    const area = this.areas().find(a => a.id === areaId);
    return area?.state ?? null;
  }

  private getSystemUsingName(systemUsingId: number | null | undefined): string | null {
    if (!systemUsingId) return null;
    const systemUsing = this.systemTypes().find(s => s.id === systemUsingId);
    return systemUsing?.systemUsingName ?? null;
  }

  showForm(): void {
    this.isFormVisible.set(true);
    this.editingCompany.set(null);
    this.companyForm.reset();
    this.hideSuggestions();
  }

  hideForm(): void {
    this.isFormVisible.set(false);
    this.editingCompany.set(null);
    this.companyForm.reset();
    this.hideSuggestions();
  }

  onEditCompany(company: CompanyResponse): void {
    this.editingCompany.set(company);
    this.isFormVisible.set(true);
    this.hideSuggestions();
    this.companyForm.patchValue({
      companyName: company.companyName,
      companyAddress: company.companyAddress,
      companyTelephone: company.companyTelephone,
      contactPerson: company.contactPerson,
      email: company.email,
      systemUsingId: company.systemUsingID,
      customerTypeId: company.customerTypeID,
      areaId: company.areaID
    });
  }

  onDeleteCompany(company: CompanyResponse): void {
    if (!company.id || !company.companyName) return;

    this.toastService.showDeleteConfirmation(company.companyName).then(confirmed => {
      if (confirmed && company.id) {
        this.deleteCompany(company.id);
      }
    });
  }

  onSubmit(): void {
    if (this.companyForm.valid) {
      const companyRequest: CompanyRequest = {
        companyName: this.companyForm.value.companyName?.trim() || '',
        companyAddress: this.companyForm.value.companyAddress?.trim() || '',
        companyTelephone: this.companyForm.value.companyTelephone?.trim() || '',
        contactPerson: this.companyForm.value.contactPerson?.trim() || '',
        email: this.companyForm.value.email?.trim() || '',
        systemUsingID: this.companyForm.value.systemUsingId ? Number(this.companyForm.value.systemUsingId) : undefined,
        customerTypeID: this.companyForm.value.customerTypeId ? this.companyForm.value.customerTypeId.toString() : undefined,
        areaID: this.companyForm.value.areaId ? this.companyForm.value.areaId.toString() : undefined
      };

      if (this.editingCompany()) {
        this.updateCompany(companyRequest);
      } else {
        this.createCompany(companyRequest);
      }
    } else {
      this.markAllFieldsAsTouched();
    }
  }

  private createCompany(companyRequest: CompanyRequest): void {
    this.companyService.createCompany({ body: companyRequest }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.showErrorToast(response.errorMessage);
        } else {
          this.loadCompanies();
          this.hideForm();
          this.showSuccessToast('Company created successfully.');
        }
      },
      error: (error) => {
        console.error('Error creating company:', error);
        this.showErrorToast(error.message || 'Failed to create company');
      }
    });
  }

  private updateCompany(companyRequest: CompanyRequest): void {
    const editingCompany = this.editingCompany();
    if (!editingCompany?.id) return;

    this.companyService.patchCompany({
      id: editingCompany.id,
      body: companyRequest
    }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.showErrorToast(response.errorMessage);
        } else {
          this.loadCompanies();
          this.hideForm();
          this.showSuccessToast('Company updated successfully.');
        }
      },
      error: (error) => {
        console.error('Unexpected error:', error);
        this.showErrorToast('An unexpected error occurred.');
      }
    });
  }

  private deleteCompany(id: number): void {
    this.companyService.deleteCompany({ id }).subscribe({
      next: (response) => {
        if (response.errorMessage) {
          this.showErrorToast(response.errorMessage);
        } else {
          this.loadCompanies();
          this.showSuccessToast('Company deleted successfully.');
        }
      },
      error: (error) => {
        console.error('Unexpected error:', error);
        this.showErrorToast('An unexpected error occurred.');
      }
    });
  }

  private markAllFieldsAsTouched(): void {
    Object.keys(this.companyForm.controls).forEach((key) => {
      this.companyForm.get(key)?.markAsTouched();
    });
  }
}