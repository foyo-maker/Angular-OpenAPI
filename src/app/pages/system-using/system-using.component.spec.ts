import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SystemUsingComponent } from './system-using.component';

describe('SystemUsingComponent', () => {
  let component: SystemUsingComponent;
  let fixture: ComponentFixture<SystemUsingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemUsingComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SystemUsingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
