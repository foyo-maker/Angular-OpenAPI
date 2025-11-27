import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExportActivityCallsComponent } from './export-activity-calls.component';

describe('ExportActivityCallsComponent', () => {
  let component: ExportActivityCallsComponent;
  let fixture: ComponentFixture<ExportActivityCallsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExportActivityCallsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExportActivityCallsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
