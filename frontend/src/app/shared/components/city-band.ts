import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { tn } from '../../core/i18n/i18n';
import { cityColor } from '../city';

export interface CityCount { city: string; count: number }

/**
 * The job market as one band: each city is as wide as its share of jobs (never narrower than
 * its name) and opens the search for that city. On phones, where the narrow cities couldn't hold their name, it becomes a bar list.
 */
@Component({
  selector: 'app-city-band',
  imports: [RouterLink],
  template: `
    <ul>
      @for (c of rows(); track c.city) {
        <li [style.flex-grow]="c.count" [style.--fill]="c.color.fill" [style.--on-fill]="c.color.ink">
          <a routerLink="/jobs" [queryParams]="{ city: c.city }" [attr.aria-label]="c.city + ', ' + c.text">
            <span class="name">{{ c.city }}</span>
            <span class="track"><span class="bar" [style.width.%]="c.share"></span></span>
            <span class="count">{{ c.count }}</span>
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: flex; gap: 2px; }
    li { flex-basis: 0; min-width: max-content; }
    a {
      display: flex; flex-direction: column; justify-content: space-between;
      height: 132px; box-sizing: border-box; padding: 10px 12px 8px;
      background: var(--fill); color: var(--on-fill);
      text-decoration: none; font-family: var(--mtj-font-tight); line-height: 1;
      transition: padding 120ms ease-out;
    }
    .name { font-size: 1.625rem; font-weight: 750; }
    .count { font-size: 2.5rem; font-weight: 800; }
    .track { display: none; }
    a:hover { padding-bottom: 16px; }
    a:hover .name { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
    a:active { padding-bottom: 8px; }
    a:focus-visible { position: relative; z-index: 1; }

    @media (max-width: 860px) {
      ul { flex-direction: column; gap: 0; }
      li { min-width: 0; }
      a, a:hover, a:active {
        display: grid; grid-template-columns: 92px 1fr 28px; align-items: center; gap: 10px;
        height: 36px; padding: 0; background: none; color: var(--mtj-ink);
      }
      .name { font-size: 1.375rem; }
      .count { font-size: 1.375rem; font-weight: 700; text-align: right; }
      .track { display: block; }
      .bar { display: block; height: 20px; background: var(--fill); }
    }
  `,
})
export class CityBand {
  readonly cities = input.required<CityCount[]>();

  protected readonly rows = computed(() => {
    const max = Math.max(1, ...this.cities().map((c) => c.count));
    return this.cities().map((c) => ({
      ...c,
      color: cityColor(c.city),
      share: (c.count / max) * 100,
      text: tn('market.jobs', c.count),
    }));
  });
}
