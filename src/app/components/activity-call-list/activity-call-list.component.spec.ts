import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActivityCallListComponent } from './activity-call-list.component';

describe('ActivityCallListComponent', () => {
  let component: ActivityCallListComponent;
  let fixture: ComponentFixture<ActivityCallListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActivityCallListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActivityCallListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
