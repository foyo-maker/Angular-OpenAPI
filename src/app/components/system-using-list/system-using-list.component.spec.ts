import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SystemUsingListComponent } from './system-using-list.component';

describe('SystemUsingListComponent', () => {
  let component: SystemUsingListComponent;
  let fixture: ComponentFixture<SystemUsingListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemUsingListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SystemUsingListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
