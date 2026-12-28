import { Component, computed, input } from '@angular/core';

export interface BarRow { label: string; count: number }

/** A ranked or ordered set of counts: name, bar on a shared scale, number. Real text, so it can be read aloud and translated. */
@Component({
  selector: 'app-bar-list',
  template: `
    <ul>
      @for (r of bars(); track r.label) {
        <li>
          <span class="label">{{ r.label }}</span>
          <span class="track"><span class="bar" [style.width.%]="r.share"></span></span>
          <span class="num">{{ r.count }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: minmax(96px, 36%) 1fr 28px; align-items: center; gap: 12px; min-height: 32px; }
    .label { overflow-wrap: anywhere; line-height: 1.2; }
    .bar { display: block; height: 12px; min-width: 2px; background: var(--mtj-ink); }
    li:hover .label { font-weight: 700; }
    .num { text-align: right; font-weight: 650; }
  `,
})
export class BarList {
  readonly rows = input.required<BarRow[]>();
  protected readonly bars = computed(() => {
    const max = Math.max(1, ...this.rows().map((r) => r.count));
    return this.rows().map((r) => ({ ...r, share: (r.count / max) * 100 }));
  });
}
