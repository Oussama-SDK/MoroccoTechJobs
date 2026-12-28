import { Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

/** Empty screens explain what to do next; the action goes in the projected content. */
@Component({
  selector: 'app-empty-state',
  imports: [MatIcon],
  template: `
    <mat-icon aria-hidden="true">{{ icon() }}</mat-icon>
    <h3>{{ title() }}</h3>
    <p class="muted">{{ message() }}</p>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 40px 16px; gap: 6px; }
    mat-icon { width: 40px; height: 40px; font-size: 40px; color: var(--mtj-ink-3); }
    p { max-width: 44ch; }
    .actions { margin-top: 10px; }
  `,
})
export class EmptyState {
  readonly icon = input('search_off');
  readonly title = input.required<string>();
  readonly message = input('');
}
