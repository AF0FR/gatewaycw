import pages from './app/pages.json';
import {ChangeDetectionStrategy, Component, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, RouterOutlet, withInMemoryScrolling } from '@angular/router';
import { GatewayCwPage } from './app/gateway-cw.page';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class App {}

bootstrapApplication(App, {
  providers: [
    provideZoneChangeDetection(),
    provideHttpClient(),
    provideRouter([
      ...Object.keys(pages).map(path => ({ path, component: GatewayCwPage })),
      { path: 'gatewaycw', component: GatewayCwPage },
      { path: '**', redirectTo: '404' }
    ], withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }))
  ]
}).catch(console.error);

if (document.querySelector('meta[name="gcw-analytics"]')) {
  void import('@vercel/analytics').then(({inject}) => inject({
    mode: 'production',
    beforeSend(event) {
      const url = new URL(event.url, location.origin);
      const path = url.pathname.slice(1);
      if (!Object.hasOwn(pages, path) || ['members', 'admin', '404'].includes(path)) return null;
      return {...event, url: url.origin + url.pathname};
    }
  }));
}
