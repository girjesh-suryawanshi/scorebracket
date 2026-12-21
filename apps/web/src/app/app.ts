import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TosToastContainerComponent } from './shared/ui/tos-toast.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TosToastContainerComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App { }
