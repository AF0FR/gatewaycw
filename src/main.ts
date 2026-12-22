import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withInMemoryScrolling } from '@angular/router';
import { GatewayCwPage } from './app/gateway-cw.page';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class App {}

bootstrapApplication(App, {
  providers: [
    provideHttpClient(),
    provideRouter([
      { path: '', component: GatewayCwPage, pathMatch: 'full' },
      { path: 'gatewaycw', component: GatewayCwPage }
    ], withInMemoryScrolling({ anchorScrolling: 'enabled' }))
  ]
}).catch(console.error);
