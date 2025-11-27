import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [],
  templateUrl: './not-found.component.html',
  styleUrls: ['./not-found.component.scss']
})
export class NotFoundComponent {
  private router = inject(Router);

  constructor() {
    // Auto-redirect to dashboard after 3 seconds
    setTimeout(() => {
      console.log('NotFoundComponent: Auto-redirecting to dashboard');
      this.router.navigate(['/dashboard']);
    }, 3000);
  }
}