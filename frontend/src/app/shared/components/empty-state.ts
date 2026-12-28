import { Component, input } from '@angular/core';

/** Empty screens explain what to do next; the action goes in the projected content. */
@Component({
  selector: 'app-empty-state',
  template: `
    <h2>{{ title() }}</h2>
    <p class="muted">{{ message() }}</p>
    <div class="actions"><ng-content /></div>
  `,
  styles: `
    :host { display: block; padding: 32px 0 40px; }
    p { max-width: 52ch; margin-top: 8px; }
    .actions { margin-top: 20px; }
    .actions:empty { display: none; }
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
}
