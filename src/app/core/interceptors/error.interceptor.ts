import { Injectable } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import Swal from 'sweetalert2';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      handleError(error);
      return throwError(() => new Error(error.error?.message || 'An unexpected error occurred.'));
    })
  );
};

function handleError(error: HttpErrorResponse) {
  const { status, error: data, statusText } = error;

  let errorMessage = data?.message || 'Something went wrong.';

  switch (status) {
    case 401:
      Swal.fire({
        title: 'Unauthorized Access',
        text: 'You do not have permission. Please login.',
        icon: 'warning',
        confirmButtonText: 'Login',
      }).then((result) => {
        if (result.isConfirmed) {
          window.location.href = '/login';
        }
      });
      break;

    case 400:
      Swal.fire({
        icon: 'error',
        title: 'Error',
        html: errorMessage
      });
      break;

    case 404:
      Swal.fire({
        icon: 'error',
        title: 'Not Found',
        html: errorMessage
      });
      break;

    case 500:
      Swal.fire({
        icon: 'error',
        title: 'Server Error',
        text: data?.detail || errorMessage
      });
      break;

    default:
      Swal.fire({
        icon: 'info',
        title: 'Oops!',
        text: errorMessage
      });
      break;
  }
}