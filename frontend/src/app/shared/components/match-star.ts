import { Component, computed, input } from '@angular/core';
import { t } from '../../core/i18n/i18n';

/**
 * CV match score shown inside an eight-pointed star (khatam), the app's single decorative motif.
 * Tiers: strong (≥80) solid saffron, fair (60–79) light saffron, weak (<60) neutral, none = dashed outline.
 */
@Component({
  selector: 'app-match-star',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 40 40" aria-hidden="true">
      <g [class]="'star ' + tier()">
        <rect x="8" y="8" width="24" height="24" rx="2.5" />
        <rect x="8" y="8" width="24" height="24" rx="2.5" transform="rotate(45 20 20)" />
      </g>
      <text x="20" y="20" dominant-baseline="central" text-anchor="middle" [class]="'label ' + tier()">
        {{ score() ?? '–' }}
      </text>
    </svg>
    <span class="sr-only">{{ ariaLabel() }}</span>
  `,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; }
    .star rect { stroke-width: 1.5; }
    .strong rect { fill: var(--mtj-saffron); stroke: var(--mtj-saffron); }
    .fair rect { fill: color-mix(in srgb, var(--mtj-saffron) 28%, var(--mtj-surface)); stroke: var(--mtj-saffron); }
    .weak rect { fill: var(--mtj-canvas); stroke: var(--mtj-line); }
    .none rect { fill: none; stroke: var(--mtj-ink-3); stroke-dasharray: 3 3; }
    text { font: 700 12px var(--mtj-font); font-variant-numeric: tabular-nums; }
    .label.strong { fill: #3b2604; }
    .label.fair { fill: var(--mtj-saffron-ink); }
    .label.weak, .label.none { fill: var(--mtj-ink-3); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class MatchStar {
  readonly score = input<number | null>(null);
  readonly size = input(40);

  protected readonly tier = computed(() => {
    const s = this.score();
    if (s === null || s === undefined) return 'none';
    if (s >= 80) return 'strong';
    if (s >= 60) return 'fair';
    return 'weak';
  });

  protected readonly ariaLabel = computed(() =>
    this.score() === null ? t('match.none') : t('match.score', { score: this.score()! }),
  );
}
