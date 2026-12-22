import pages from './app/pages.json';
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
      ...Object.keys(pages).map(path => ({ path, component: GatewayCwPage })),
      { path: 'gatewaycw', component: GatewayCwPage },
      { path: '**', redirectTo: '404' }
    ], withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }))
  ]
}).catch(console.error);
