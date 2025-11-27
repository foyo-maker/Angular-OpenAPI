// src/app/core/services/toast.service.ts
import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  showSuccessToast(message: string): void {
    Swal.fire({
      icon: 'success',
      title: 'Success',
      text: message,
      toast: true,
      timer: 3000,
      timerProgressBar: true,
      showConfirmButton: false
    });
  }

  showErrorToast(message: string): void {
    Swal.fire({
      icon: 'error',
      title: 'Error',
      text: message,
      toast: true,
      timer: 3000,
      timerProgressBar: true,
      showConfirmButton: false
    });
  }

  showDeleteConfirmation(entityName: string): Promise<boolean> {
    return Swal.fire({
      title: 'Are you sure?',
      text: `Do you want to delete "${entityName}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, delete it!',
      cancelButtonText: 'Cancel'
    }).then(result => result.isConfirmed);
  }
}
