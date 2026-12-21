import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <div class="min-h-screen bg-[#F5F7FC] text-[#0F172A] flex flex-col">
      <ng-content />
      <router-outlet />
    </div>
  `,
})
export class AuthLayoutComponent {}
