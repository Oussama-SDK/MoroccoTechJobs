import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBar } from '@angular/material/progress-bar';
import { Event, NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { TPipe } from './shared/pipes/t.pipe';

const isNavEvent = (e: Event) =>
  e instanceof NavigationStart || e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError;

/**
 * Root component. Shows a thin progress bar while the router waits on guards
 * (session check) or downloads a lazy page, so a full reload never shows a blank screen.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatProgressBar, TPipe],
  template: `
    @if (navigating()) {
      <mat-progress-bar class="route-progress" mode="indeterminate" [attr.aria-label]="'app.loadingPage' | t" />
    }
    <router-outlet />
  `,
  styles: `.route-progress { position: fixed; top: 0; left: 0; right: 0; z-index: 1000; }`,
})
export class App {
  protected readonly navigating = toSignal(
    inject(Router).events.pipe(
      filter(isNavEvent),
      map((e) => e instanceof NavigationStart),
    ),
    { initialValue: true },
  );
}
