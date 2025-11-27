import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActivityCallComponent } from './activity-call.component';

describe('ActivityCallComponent', () => {
  let component: ActivityCallComponent;
  let fixture: ComponentFixture<ActivityCallComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActivityCallComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActivityCallComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
