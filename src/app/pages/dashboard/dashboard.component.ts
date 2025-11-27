import { Component, inject, signal, OnInit, ViewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivityCallService } from '../../services/services/activity-call.service';
import { CompanyService } from '../../services/services/company.service';
import { ActivityTypeService } from '../../services/services/activity-type.service';
import { SystemUsingService } from '../../services/services/system-using.service';
import { UserService } from '../../services/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { ActivityCallResponse, CompanyResponse, ActivityTypeResponse, SystemUsingResponse, UserResponse } from '../../services/models';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { ExportActivityCallsComponent } from '../../components/export-activity-calls/export-activity-calls.component';
import { ActivityCallListComponent } from '../../components/activity-call-list/activity-call-list.component';
import Swal from 'sweetalert2';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { EmailService } from '../../services/services';
import { LoadingSpinnerComponent } from '../../components/loading-spinner/loading-spinner.component';
import { ToastService } from '../../core/services/toast.service';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    NavbarComponent,
    ActivityCallListComponent,
    ExportActivityCallsComponent,
    LoadingSpinnerComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('pieChartCanvas', { static: false }) pieChartCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('lineChartCanvas', { static: false }) lineChartCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild(ExportActivityCallsComponent) exportComponent!: ExportActivityCallsComponent;

  private activityCallService = inject(ActivityCallService);
  private companyService = inject(CompanyService);
  private activityTypeService = inject(ActivityTypeService);
  private systemUsingService = inject(SystemUsingService);
  private userService = inject(UserService);
  private emailService = inject(EmailService);
  private router = inject(Router);
  authService = inject(AuthService);
  private toastService = inject(ToastService);

  private pieChartInstance: Chart<'pie'> | null = null;
  private lineChartInstance: Chart<'line'> | null = null;
  private http = inject(HttpClient);

  isLoading = signal(false);
  activityCalls = signal<ActivityCallResponse[]>([]);
  companies = signal<{ [id: number]: string }>({});
  companyList = signal<CompanyResponse[]>([]);
  activityTypes = signal<{ [id: number]: string }>({});
  systems = signal<{ [id: number]: string }>({});
  users = signal<UserResponse[]>([]);
  selectedUser = signal<number | null>(null);
  totalCalls = signal(0);
  activeCompanies = signal(0);
  userCalls = signal(0);
  recentCalls = signal<ActivityCallResponse[]>([]);
  startDate: string | null = null;
  endDate: string | null = null;
  sortColumn = signal<'callDate' | 'companyName' | 'contactPerson' | 'createdBy' | 'typeID' | 'systemUsingID'>('callDate');
  sortDirection = signal<'asc' | 'desc'>('desc');
  isAdmin = signal(false);
  isDetailsVisible = signal(false);
  selectedCall = signal<ActivityCallResponse | null>(null);
  selectedCompany = signal<CompanyResponse | null>(null);
  companyCallHistory = signal<ActivityCallResponse[]>([]);
  isGenerating = signal(false); // Changed to signal

  ngOnInit(): void {
    const currentUser = this.authService.currentUser();
    if (currentUser) {
      this.isAdmin.set(currentUser.role === 'Admin');
      if (!this.isAdmin()) {
        this.selectedUser.set(currentUser.id);
      }
    }
    this.loadData();
  }

  ngAfterViewInit(): void { }

  ngOnDestroy(): void {
    if (this.pieChartInstance) this.pieChartInstance.destroy();
    if (this.lineChartInstance) this.lineChartInstance.destroy();
  }

  loadData(): void {
    this.isLoading.set(true);
    Promise.all([
      this.activityCallService.getAllActivityCall().toPromise(),
      this.companyService.getAllCompany().toPromise(),
      this.activityTypeService.getAllActivityType().toPromise(),
      this.userService.getAllUsers().toPromise(),
      this.systemUsingService.getAllSystemUsing().toPromise()
    ]).then(([calls, companies, types, users, systems]) => {
      console.log('Sample callDate formats:', calls?.map(c => c.callDate).slice(0, 5));
      this.activityCalls.set(calls || []);
      this.companyList.set(companies || []);
      this.companies.set(Object.fromEntries((companies ?? []).map(c => [c.id, c.companyName])));
      this.activityTypes.set(Object.fromEntries((types ?? []).map(t => [t.id, t.name])));
      this.users.set(users || []);
      this.systems.set(Object.fromEntries((systems ?? []).map(s => [s.id, s.systemUsingName])));
      this.updateDashboard();
      if (this.pieChartCanvas?.nativeElement && this.lineChartCanvas?.nativeElement) {
        this.createPieChart();
        this.createLineChart();
        this.updatePieChart();
        this.updateLineChart();
      }
      this.isLoading.set(false);
    }).catch(error => {
      console.error('Error loading data:', error);
      this.toastService.showErrorToast(error.message || 'Failed to load dashboard data');
      this.isLoading.set(false);
    });
  }

  private normalizeDate(date: Date | string): string {
    let d: Date;
    if (typeof date === 'string') {
      d = new Date(date);
    } else {
      d = date;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  onDateChange(): void {
    this.updateDashboard();
  }

  onUserChange(event: Event): void {
    if (!this.isAdmin()) {
      const currentUser = this.authService.currentUser();
      if (currentUser) {
        this.selectedUser.set(currentUser.id);
      }
      return;
    }
    const target = event.target as HTMLSelectElement;
    const userId = target.value ? Number(target.value) : null;
    this.selectedUser.set(userId);
    this.updateDashboard();
  }

  generateDailyReport(): void {
    this.isGenerating.set(true);
    this.exportComponent.showExportModal(true); // Open modal in daily report mode
  }

  updateDashboard(): void {
    const allCalls = this.activityCalls();
    let filteredCalls = [...allCalls];

    let selectedUserId = this.selectedUser();
    if (!this.isAdmin()) {
      const currentUser = this.authService.currentUser();
      selectedUserId = currentUser ? currentUser.id : null;
      this.selectedUser.set(selectedUserId);
    }

    if (selectedUserId) {
      filteredCalls = filteredCalls.filter(c => c.createdBy === selectedUserId);
    }

    if (this.startDate || this.endDate) {
      const start = this.startDate ? new Date(this.startDate) : null;
      const end = this.endDate ? new Date(this.endDate) : null;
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

    this.totalCalls.set(allCalls.length);
    this.userCalls.set(filteredCalls.length);
    this.activeCompanies.set(new Set(filteredCalls.map(c => c.companyID).filter(id => id != null)).size);
    this.recentCalls.set(this.sortRecentCalls(filteredCalls));

    this.updatePieChart();
    this.updateLineChart();
  }

  createPieChart(): void {
    const ctx = this.pieChartCanvas.nativeElement.getContext('2d');
    if (ctx) {
      if (this.pieChartInstance) this.pieChartInstance.destroy();
      this.pieChartInstance = new Chart<'pie', number[], string>(ctx, {
        type: 'pie',
        data: {
          labels: [],
          datasets: [{ data: [], backgroundColor: ['#667eea', '#764ba2', '#90cdf4', '#f6ad55', '#fc8181', '#68d391', '#f093fb'], borderColor: '#fff', borderWidth: 2 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { padding: 20, usePointStyle: true, font: { size: 12 } } },
            tooltip: {
              callbacks: {
                label: (context) => {
                  const label = context.label || '';
                  const value = context.parsed;
                  const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
                  const percentage = total ? ((value / total) * 100).toFixed(1) : '0';
                  return `${label}: ${value} calls (${percentage}%)`;
                }
              }
            }
          }
        }
      });
    }
  }

  createLineChart(): void {
    const ctx = this.lineChartCanvas.nativeElement.getContext('2d');
    if (ctx) {
      if (this.lineChartInstance) this.lineChartInstance.destroy();
      this.lineChartInstance = new Chart<'line', number[], string>(ctx, {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            label: 'Daily Calls',
            data: [],
            borderColor: '#667eea',
            backgroundColor: 'rgba(102, 126, 234, 0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#667eea',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, grid: { color: 'rgba(0, 0, 0, 0.1)' }, ticks: { stepSize: 1 } },
            x: { grid: { color: 'rgba(0, 0, 0, 0.1)' }, ticks: { maxTicksLimit: 10 } }
          },
          plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
          interaction: { mode: 'nearest', axis: 'x', intersect: false }
        }
      });
    }
  }

  updatePieChart(): void {
    if (!this.pieChartInstance) return;
    const calls = this.activityCalls();
    const selectedUserId = this.selectedUser();
    const filteredCalls = selectedUserId ? calls.filter(c => c.createdBy === selectedUserId) : calls;
    const userCounts = this.users().map(user => ({
      label: user.name ?? 'Unknown',
      count: filteredCalls.filter(c => c.createdBy === user.id).length
    })).filter(uc => uc.count > 0);
    this.pieChartInstance.data.labels = userCounts.map(uc => uc.label);
    this.pieChartInstance.data.datasets[0].data = userCounts.map(uc => uc.count);
    this.pieChartInstance.update('none');
  }

  updateLineChart(): void {
    if (!this.lineChartInstance) return;
    let calls = this.activityCalls();
    let selectedUserId = this.selectedUser();
    let filteredCalls = selectedUserId ? calls.filter(c => c.createdBy === selectedUserId) : calls;
    const today = new Date();
    let start: Date;
    let end: Date;

    if (this.startDate) {
      start = new Date(this.startDate);
      start.setHours(0, 0, 0, 0);
    } else {
      start = new Date(today);
      start.setDate(today.getDate() - 29);
      start.setHours(0, 0, 0, 0);
    }

    if (this.endDate) {
      end = new Date(this.endDate);
      end.setHours(23, 59, 59, 999);
    } else {
      end = new Date(today);
      end.setHours(23, 59, 59, 999);
    }

    if (end < start) {
      end = new Date(start);
      end.setDate(start.getDate() + 29);
      end.setHours(23, 59, 59, 999);
    }

    filteredCalls = filteredCalls.filter(c => {
      if (!c.callDate) return false;
      const callDate = new Date(c.callDate);
      return callDate >= start && callDate <= end;
    });

    const labels: string[] = [];
    const counts: number[] = [];
    const currentDate = new Date(start);

    while (currentDate <= end) {
      const dateStr = this.normalizeDate(currentDate);
      labels.push(currentDate.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' }));
      const dayCount = filteredCalls.filter(c => {
        if (!c.callDate) return false;
        const callDateStr = this.normalizeDate(c.callDate);
        return callDateStr === dateStr;
      }).length;
      counts.push(dayCount);
      currentDate.setDate(currentDate.getDate() + 1);
    }

    this.lineChartInstance.data.labels = labels;
    this.lineChartInstance.data.datasets[0].data = counts;
    this.lineChartInstance.update('none');
  }

  sortRecentCalls(calls: ActivityCallResponse[]): ActivityCallResponse[] {
    const column = this.sortColumn();
    const direction = this.sortDirection();
    return [...calls].sort((a, b) => {
      let aValue: any;
      let bValue: any;
      switch (column) {
        case 'callDate':
          aValue = a.callDate ? new Date(a.callDate).getTime() : 0;
          bValue = b.callDate ? new Date(b.callDate).getTime() : 0;
          break;
        case 'companyName':
          aValue = a.companyID ? (this.companies()[a.companyID] || '').toLowerCase() : '';
          bValue = b.companyID ? (this.companies()[b.companyID] || '').toLowerCase() : '';
          break;
        case 'contactPerson':
          aValue = (a.contactPerson || '').toLowerCase();
          bValue = (b.contactPerson || '').toLowerCase();
          break;
        case 'createdBy':
          aValue = this.getUserName(a.createdBy).toLowerCase();
          bValue = this.getUserName(b.createdBy).toLowerCase();
          break;
        case 'typeID':
          aValue = a.typeID ? (this.activityTypes()[a.typeID] || '').toLowerCase() : '';
          bValue = b.typeID ? (this.activityTypes()[b.typeID] || '').toLowerCase() : '';
          break;
        default:
          return 0;
      }
      if (aValue < bValue) return direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  }

  onSort(column: 'callDate' | 'companyName' | 'contactPerson' | 'createdBy' | 'typeID' | 'systemUsingID'): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set('asc');
    }
    const calls = this.activityCalls();
    const selectedUserId = this.selectedUser();
    const filteredCalls = selectedUserId ? calls.filter(c => c.createdBy === selectedUserId) : calls;
    const sortedCalls = this.sortRecentCalls(filteredCalls);
    this.recentCalls.set(sortedCalls);
  }

  getSortIcon(column: 'callDate' | 'companyName' | 'contactPerson' | 'createdBy' | 'typeID' | 'systemUsingID'): string {
    if (this.sortColumn() !== column) return 'fas fa-sort';
    return this.sortDirection() === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  showDetails(call: ActivityCallResponse): void {
    this.selectedCall.set(call);
    const company = this.companyList().find(c => c.id === call.companyID);
    this.selectedCompany.set(company || null);
    if (call.companyID) {
      this.loadCompanyCallHistory(call.companyID);
    }
    this.isDetailsVisible.set(true);
  }

  hideDetails(): void {
    this.isDetailsVisible.set(false);
    this.selectedCall.set(null);
    this.selectedCompany.set(null);
    this.companyCallHistory.set([]);
  }

  loadCompanyCallHistory(companyID: number): void {
    const allCalls = this.activityCalls();
    const history = allCalls.filter(call => call.companyID === companyID);
    this.companyCallHistory.set(history);
  }

  showExportModal(): void {
    this.exportComponent.showExportModal(false);
  }

  getUserName(userId: number | undefined): string {
    if (!userId) return 'Unknown';
    const user = this.users().find(u => u.id === userId);
    return user?.name ?? 'Unknown';
  }
}