import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { ActivityCallService } from '../../services/services/activity-call.service';
import { CompanyService } from '../../services/services/company.service';
import { ActivityTypeService } from '../../services/services/activity-type.service';
import { SystemUsingService } from '../../services/services/system-using.service';
import { UserService } from '../../services/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { EmailService } from '../../services/services';
import { ActivityCallResponse, CompanyResponse, UserResponse, ActivityTypeResponse, SystemUsingResponse, EmailRequest, EmailResponse } from '../../services/models';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { Observable, from } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-export-activity-calls',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './export-activity-calls.component.html',
  styleUrls: ['./export-activity-calls.component.scss']
})
export class ExportActivityCallsComponent {
  private activityCallService = inject(ActivityCallService);
  private companyService = inject(CompanyService);
  private activityTypeService = inject(ActivityTypeService);
  private systemUsingService = inject(SystemUsingService);
  private userService = inject(UserService);
  private authService = inject(AuthService);
  private emailService = inject(EmailService);
  private fb = inject(FormBuilder);
  private toastService = inject(ToastService);

  isExportModalVisible = signal(false);
  isExporting = signal(false);
  isDailyReportMode = signal(false);
  isAdmin = signal(false);
  users = signal<UserResponse[]>([]);
  companies = signal<{ [id: number]: string }>({});
  activityTypes = signal<{ [id: number]: string }>({});
  systems = signal<{ [id: number]: string }>({});
  companyList = signal<CompanyResponse[]>([]);

  exportForm: FormGroup;

  @Output() exportStarted = new EventEmitter<void>();
  @Output() exportCompleted = new EventEmitter<void>();

  constructor() {
    this.exportForm = this.fb.group({
      selectedDate: [''],
      startDate: [''],
      endDate: [''],
      userId: ['']
    });
    const currentUser = this.authService.currentUser();
    console.log('ExportActivityCallsComponent: Current User:', currentUser);
    this.isAdmin.set(currentUser?.role === 'Admin');
    console.log('ExportActivityCallsComponent: Is Admin:', this.isAdmin());
  }

  trackByUserId(index: number, user: UserResponse): any {
    return user.id;
  }

  showExportModal(isDailyReport: boolean = false): void {
    console.log('ExportActivityCallsComponent: showExportModal called, isAdmin:', this.isAdmin(), 'isDailyReport:', isDailyReport);
    if (!this.isAdmin() && !isDailyReport) {
      this.toastService.showErrorToast('Only admins can export activity calls.');
      return;
    }
    this.isDailyReportMode.set(isDailyReport);
    if (!isDailyReport) {
      this.loadUsers();
    }
    this.isExportModalVisible.set(true);
  }

  hideExportModal(): void {
    console.log('ExportActivityCallsComponent: hideExportModal called');
    this.isExportModalVisible.set(false);
    this.isDailyReportMode.set(false);
    this.exportForm.reset();
    this.exportCompleted.emit(); // Emit exportCompleted to reset isGenerating
  }

  private loadUsers(): void {
    console.log('ExportActivityCallsComponent: Loading users');
    this.userService.getAllUsers().subscribe({
      next: (users) => {
        this.users.set(users || []);
        console.log('ExportActivityCallsComponent: Users loaded:', users);
      },
      error: (error) => {
        console.error('ExportActivityCallsComponent: Error loading users:', error);
        this.toastService.showErrorToast('Failed to load users');
      }
    });
  }

  private loadDataForExport(): Promise<void> {
    console.log('ExportActivityCallsComponent: Loading data for export');
    return Promise.all([
      this.companyService.getAllCompany().toPromise(),
      this.activityTypeService.getAllActivityType().toPromise(),
      this.systemUsingService.getAllSystemUsing().toPromise()
    ]).then(([companies, types, systems]) => {
      this.companyList.set(companies || []);
      this.companies.set(Object.fromEntries((companies ?? []).map(c => [c.id, c.companyName])));
      this.activityTypes.set(Object.fromEntries((types ?? []).map(t => [t.id, t.name])));
      this.systems.set(Object.fromEntries((systems ?? []).map(s => [s.id, s.systemUsingName])));
      console.log('ExportActivityCallsComponent: Data loaded for export');
    }).catch(error => {
      console.error('ExportActivityCallsComponent: Error loading data for export:', error);
      this.toastService.showErrorToast('Failed to load data for export');
      throw error;

    });
  }

  private normalizeDate(date: Date | string): string {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  generateDailyExcelReport(): Observable<void> {
    console.log('ExportActivityCallsComponent: generateDailyExcelReport called');
    return new Observable<void>(observer => {
      this.isExporting.set(true);
      this.exportStarted.emit();
  
      const currentUser = this.authService.currentUser();
      console.log('ExportActivityCallsComponent: Current User Data:', currentUser);
      
      if (!currentUser?.id) {
        console.error('ExportActivityCallsComponent: Current user ID is missing or undefined');
        this.isExporting.set(false);
        this.exportCompleted.emit();
        this.toastService.showErrorToast('Current user not found.');
        observer.error(new Error('Current user not found.'));
        return;
      }
  
      this.userService.getAllUsers().subscribe({
        next: (users) => {
          const adminEmails = users
            .filter(u => u.role === 'Admin')
            .map(u => u.email)
            .filter((email): email is string => !!email);
          
          console.log('ExportActivityCallsComponent: Admin Emails:', adminEmails);
  
          if (adminEmails.length === 0) {
            console.error('ExportActivityCallsComponent: No admin emails found');
            this.isExporting.set(false);
            this.exportCompleted.emit();
            this.toastService.showErrorToast('No admin users found.');
            observer.error(new Error('No admin users found.'));
            return;
          }
  
          const selectedDate = this.exportForm.get('selectedDate')?.value;
          console.log('ExportActivityCallsComponent: Selected Date:', selectedDate);
          
          if (!selectedDate) {
            console.error('ExportActivityCallsComponent: No date selected for the daily report');
            this.isExporting.set(false);
            this.exportCompleted.emit();
            this.toastService.showErrorToast('Please select a date for the daily report.');
            observer.error(new Error('Date not selected.'));
            return;
          }
  
          const dateStr = this.normalizeDate(selectedDate);
  
          this.loadDataForExport().then(() => {
            this.activityCallService.getAllActivityCall().subscribe({
              next: (calls) => {
                console.log('ExportActivityCallsComponent: Activity calls fetched for daily report:', calls);
                let filteredCalls = calls || [];
  
                filteredCalls = filteredCalls.filter(c => {
                  if (!c.callDate || c.createdBy !== currentUser.id) return false;
                  const callDateStr = this.normalizeDate(c.callDate);
                  return callDateStr === dateStr;
                });
  
                if (filteredCalls.length === 0) {
                  console.log('ExportActivityCallsComponent: No activity calls found for user', currentUser.id, 'on', dateStr);
                  this.isExporting.set(false);
                  this.exportCompleted.emit();
                  this.hideExportModal();
                  this.toastService.showErrorToast(`No activity calls found for ${dateStr}.`);
                  observer.error(new Error(`No activity calls found for ${dateStr}.`));
                  return;
                }
  
                type ExportDataRow = {
                  [key: string]: string;
                  'Call Date': string;
                  'Company': string;
                  'System Type': string;
                  'Activity Type': string;
                  'Notes': string;
                  'Created By': string;
                  'Created Date': string;
                };
  
                const exportData: ExportDataRow[] = filteredCalls.map(call => ({
                  'Call Date': call.callDate ? this.formatDate(call.callDate) : 'N/A',
                  'Company': call.companyID ? this.companies()[call.companyID] || 'N/A' : 'N/A',
                  'System Type': this.getSystemUsingName(call.companyID),
                  'Activity Type': call.typeID ? this.activityTypes()[call.typeID] || 'N/A' : 'N/A',
                  'Notes': call.notes || 'N/A',
                  'Created By': currentUser.name || 'Unknown',
                  'Created Date': call.createdDate ? this.formatDateTime(call.createdDate) : 'N/A'
                }));
  
                const worksheet = XLSX.utils.json_to_sheet(exportData);
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, worksheet, 'Daily Activity Calls');
  
                const columnWidths = exportData.reduce((acc, row) => {
                  Object.keys(row).forEach((key, index) => {
                    const value = row[key] ? row[key].toString() : '';
                    acc[index] = Math.max(acc[index] || key.length, value.length);
                  });
                  return acc;
                }, {} as { [key: number]: number });
                worksheet['!cols'] = Object.keys(columnWidths).map(i => ({ wch: columnWidths[Number(i)] }));
  
                const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
                const fileName = `Daily_Activity_Calls_${dateStr}_${currentUser.name || 'User'}.xlsx`;
  
                let base64Content: string;
                try {
                  base64Content = btoa(
                    new Uint8Array(excelBuffer).reduce(
                      (data, byte) => data + String.fromCharCode(byte),
                      ''
                    )
                  );
                  
              
                } catch (error) {
                  console.error('ExportActivityCallsComponent: Error converting to base64:', error);
                  this.isExporting.set(false);
                  this.exportCompleted.emit();
                  this.hideExportModal();
                  this.toastService.showErrorToast('Failed to convert file to base64');
                  observer.error(error);
                  return;
                }
  
                console.log('ExportActivityCallsComponent: Base64 Attachment Size (bytes):', base64Content.length);
                if (base64Content.length > 7 * 1024 * 1024) {
                  console.error('ExportActivityCallsComponent: Attachment size exceeds 7MB');
                  this.isExporting.set(false);
                  this.exportCompleted.emit();
                  this.hideExportModal();
                  this.toastService.showErrorToast('Attachment too large. Please reduce the data size.');
                  observer.error(new Error('Attachment size exceeds 7MB'));
                  return;
                }
                  const emailRequest: EmailRequest = {
                  to: adminEmails.join(','),
                  subject: `Daily Activity Calls Report - ${dateStr} for ${currentUser.name || 'User'}`,
                  body: `Please find attached the daily activity calls report for ${currentUser.name || 'User'} on ${dateStr}.`,
                  isBodyHtml: false,
                  attachmentName: fileName,
                  attachmentData: base64Content
                };
  
                console.log('ExportActivityCallsComponent: Email Request:', {
                  ...emailRequest,
                  attachmentData: `${base64Content.substring(0, 100)}...(${base64Content.length} chars)`
                });
  
                this.emailService.sendEmail({ body: emailRequest }).subscribe({
                  next: (response: EmailResponse) => {
                    console.log('ExportActivityCallsComponent: Email sent successfully', response);
                    this.isExporting.set(false);
                    this.exportCompleted.emit();
                    this.hideExportModal();
                    this.toastService.showSuccessToast('Daily report sent successfully to admins.');
                    observer.next();
                    observer.complete();
                  },
                  error: (error) => {
                    console.error('ExportActivityCallsComponent: Error sending email:', error);
                    
                    console.error('ExportActivityCallsComponent: Error details:', {
                      status: error.status,
                      statusText: error.statusText,
                      message: error.message,
                      error: error.error
                    });
                    
                    this.isExporting.set(false);
                    this.exportCompleted.emit();
                    this.hideExportModal();
                    
                    let errorMessage = 'Failed to send daily report';
                    if (error.status === 400) {
                      errorMessage = 'Invalid request format. Please check the email data.';
                    } else if (error.status === 413) {
                      errorMessage = 'Attachment too large for email.';
                    } else if (error.status === 500) {
                      errorMessage = 'Server error. Please try again later.';
                    }
                    
                    this.toastService.showErrorToast(error?.error?.message || errorMessage);
                    observer.error(error);
                  }
                });
              },
              error: (error) => {
                console.error('ExportActivityCallsComponent: Error fetching activity calls:', error);
                this.isExporting.set(false);
                this.exportCompleted.emit();
                this.hideExportModal();
                this.toastService.showErrorToast(error?.error?.message || 'Failed to fetch activity calls for report');
                observer.error(error);
              }
            });
          }).catch(error => {
            console.error('ExportActivityCallsComponent: Failed to load data for daily report:', error);
            this.isExporting.set(false);
            this.exportCompleted.emit();
            this.hideExportModal();
            this.toastService.showErrorToast('Failed to load data for daily report');
            observer.error(error);
          });
        },
        error: (error) => {
          console.error('ExportActivityCallsComponent: Error fetching admin users:', error);
          this.isExporting.set(false);
          this.exportCompleted.emit();
          this.toastService.showErrorToast('Failed to fetch admin users');
          observer.error(error);
        }
      });
    });
  }
  


  onExport(): void {
    console.log('ExportActivityCallsComponent: onExport called, form valid:', this.exportForm.valid, 'value:', this.exportForm.value);
    if (this.exportForm.invalid) return;
    if (this.isDailyReportMode()) {
      this.generateDailyExcelReport().subscribe();
      return;
    }

    this.isExporting.set(true);
    this.exportStarted.emit();

    this.loadDataForExport().then(() => {
      this.activityCallService.getAllActivityCall().subscribe({
        next: (calls) => {
          console.log('ExportActivityCallsComponent: Activity calls fetched:', calls);
          let filteredCalls = calls || [];
          const { startDate, endDate, userId } = this.exportForm.value;

          if (userId) {
            filteredCalls = filteredCalls.filter(c => c.createdBy === Number(userId));
          }

          if (startDate || endDate) {
            const start = startDate ? new Date(startDate) : null;
            const end = endDate ? new Date(endDate) : null;
            if (start) start.setHours(0, 0, 0, 0);
            if (end) end.setHours(23, 59, 59, 999);

            filteredCalls = filteredCalls.filter(c => {
              if (!c.callDate) return false;
              const callDateStr = this.normalizeDate(c.callDate);
              const startStr = start ? this.normalizeDate(start) : null;
              const endStr = end ? this.normalizeDate(end) : null;
              return (!startStr || callDateStr >= startStr) && (!endStr || callDateStr <= endStr);
            });
          }
        
          type ExportDataRow = {
            [key: string]: string;
            'Call Date': string;
            'Company': string;
            'System Type': string;
            'Activity Type': string;
            'Notes': string;
            'Created By': string;
            'Created Date': string;
          };

          const exportData: ExportDataRow[] = filteredCalls.map(call => ({
            'Call Date': call.callDate ? this.formatDate(call.callDate) : 'N/A',
            'Company': call.companyID ? this.companies()[call.companyID] || 'N/A' : 'N/A',
            'System Type': this.getSystemUsingName(call.companyID),
            'Activity Type': call.typeID ? this.activityTypes()[call.typeID] || 'N/A' : 'N/A',
            'Notes': call.notes || 'N/A',
            'Created By': this.getUserName(call.createdBy),
            'Created Date': call.createdDate ? this.formatDateTime(call.createdDate) : 'N/A'
          }));

          const worksheet = XLSX.utils.json_to_sheet(exportData);
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, worksheet, 'Activity Calls');

          const columnWidths = exportData.reduce((acc, row) => {
            Object.keys(row).forEach((key, index) => {
              const value = row[key] ? row[key].toString() : '';
              acc[index] = Math.max(acc[index] || key.length, value.length);
            });
            return acc;
          }, {} as { [key: number]: number });
          worksheet['!cols'] = Object.keys(columnWidths).map(i => ({ wch: columnWidths[Number(i)] }));

          const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
          console.log('ExportActivityCallsComponent: Excel buffer created');
          const data = new Blob([excelBuffer], { type: 'application/octet-stream' });
          saveAs(data, `Activity_Calls_${new Date().toISOString().split('T')[0]}.xlsx`);

          this.isExporting.set(false);
          this.hideExportModal();
          this.exportCompleted.emit();
          this.toastService.showSuccessToast('Activity calls exported successfully.');
        },
        error: (error) => {
          console.error('ExportActivityCallsComponent: Error exporting activity calls:', error);
          this.isExporting.set(false);
          this.exportCompleted.emit();
          this.toastService.showErrorToast(error?.error?.message || 'Failed to export activity calls');
        }
      });
    }).catch(() => {
      console.error('ExportActivityCallsComponent: Failed to load data for export');
      this.isExporting.set(false);
      this.exportCompleted.emit();
    });
  }

  private formatDate(date: string | Date): string {
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  private formatDateTime(date: string | Date): string {
    const d = new Date(date);
    return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  }

  private getSystemUsingName(companyID: number | undefined): string {
    if (!companyID) return 'N/A';
    const company = this.companyList().find(c => c.id === companyID);
    return company?.systemUsingID ? this.systems()[company.systemUsingID] || 'N/A' : 'N/A';
  }

  private getUserName(userId: number | undefined): string {
    if (!userId) return 'Unknown';
    const user = this.users().find(u => u.id === userId);
    return user?.name ?? 'Unknown';
  }
} 