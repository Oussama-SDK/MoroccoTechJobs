import { Component, computed, input } from '@angular/core';
import { cityColor } from '../city';
import { TPipe } from '../pipes/t.pipe';

/**
 * The city of a job, lettered on its colour. Solid means you go there; hollow means the job is
 * remote (the row also says so in words).
 */
@Component({
  selector: 'app-city-plate',
  imports: [TPipe],
  template: `{{ city() ?? ('common.morocco' | t) }}`,
  styles: `
    :host {
      display: inline-block; box-sizing: border-box;
      padding: 4px 8px 3px;
      border: 2px solid var(--fill);
      background: var(--fill); color: var(--on-fill);
      font: 750 1.1875rem/1.1 var(--mtj-font-tight);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    :host(.remote) { background: transparent; color: var(--mtj-ink); }
  `,
  host: {
    '[style.--fill]': 'color().fill',
    '[style.--on-fill]': 'color().ink',
    '[class.remote]': 'remote()',
  },
})
export class CityPlate {
  readonly city = input<string | null>(null);
  readonly remote = input(false);
  protected readonly color = computed(() => cityColor(this.city()));
}
