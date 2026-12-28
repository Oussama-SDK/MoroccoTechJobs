import { Component, computed, input } from '@angular/core';
import { t } from '../../core/i18n/i18n';

/**
 * CV match score out of 100: a condensed figure over a bar of the same value.
 * Renders nothing when there is no score yet, so unscored lists stay quiet.
 */
@Component({
  selector: 'app-match-score',
  template: `
    @if (score() !== null) {
      <span class="figure" aria-hidden="true">{{ score() }}</span>
      <span class="track" aria-hidden="true"><span [style.width.%]="score()"></span></span>
      <span class="sr-only">{{ label() }}</span>
    }
  `,
  styles: `
    :host { display: inline-flex; flex-direction: column; gap: 4px; width: 44px; flex: none; }
    :host(.large) { width: 96px; gap: 8px; }
    .figure { font: 800 1.75rem/0.9 var(--mtj-font-tight); }
    :host(.large) .figure { font-size: 4.5rem; }
    .track { height: 4px; background: var(--mtj-line); }
    .track span { display: block; height: 100%; background: var(--mtj-ink); }
  `,
  host: { '[class.large]': 'large()' },
})
export class MatchScore {
  readonly score = input<number | null>(null);
  readonly large = input(false);
  protected readonly label = computed(() => t('match.score', { score: this.score() ?? 0 }));
}
