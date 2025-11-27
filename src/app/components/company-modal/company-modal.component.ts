// import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
// import { CompanyRequest } from '../../services/models';

// @Component({
//   selector: 'app-company-modal',
//   standalone: true,
//   imports: [CommonModule, FormsModule, ReactiveFormsModule],
//   templateUrl: './company-modal.component.html',
//   styleUrl: './company-modal.component.scss'
// })
// export class CompanyModalComponent {
//   private fb = inject(FormBuilder);

//   @Input() isVisible = false;
//   @Output() hide = new EventEmitter<void>();
//   @Output() submit = new EventEmitter<CompanyRequest>();

//   companyForm: FormGroup;

//   constructor() {
//     this.companyForm = this.fb.group({
//       companyName: ['', [Validators.required]],
//       companyAddress: ['', [Validators.maxLength(500)]],
//       companyTelephone: ['', [Validators.maxLength(50)]],
//       contactPerson: ['', [Validators.maxLength(100)]],
//       email: ['', [Validators.email, Validators.maxLength(100)]]
//     });
//   }

//   onSubmit() {
//     if (this.companyForm.valid) {
//       const companyRequest: CompanyRequest = {
//         companyName: this.companyForm.value.companyName.trim(),
//         companyAddress: this.companyForm.value.companyAddress?.trim() || '',
//         companyTelephone: this.companyForm.value.companyTelephone?.trim() || '',
//         contactPerson: this.companyForm.value.contactPerson?.trim() || '',
//         email: this.companyForm.value.email?.trim() || ''
//       };
//       this.submit.emit(companyRequest);
//     } else {
//       this.markAllFieldsAsTouched();
//     }
//   }

//   onHide() {
//     this.hide.emit();
//   }

//   private markAllFieldsAsTouched() {
//     Object.keys(this.companyForm.controls).forEach((key) => {
//       this.companyForm.get(key)?.markAsTouched();
//     });
//   }
// }