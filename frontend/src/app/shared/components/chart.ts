import { Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

/** Reads a CSS custom property so charts follow the light/dark theme tokens. */
export function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Thin Chart.js wrapper. Re-creates the chart whenever the config signal changes,
 * and destroys it with the component to avoid leaking canvas contexts.
 */
@Component({
  selector: 'app-chart',
  template: `<div class="wrap" [style.height.px]="height()"><canvas #canvas [attr.aria-label]="label()" role="img"></canvas></div>`,
  styles: `.wrap { position: relative; width: 100%; }`,
})
export class ChartView implements OnDestroy {
  readonly config = input.required<ChartConfiguration<ChartType>>();
  readonly height = input(260);
  readonly label = input('Chart');

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart;

  constructor() {
    Chart.defaults.font.family = 'Sofia Sans, system-ui, sans-serif';
    Chart.defaults.font.size = 15;
    effect(() => {
      const config = this.config();
      this.chart?.destroy();
      Chart.defaults.color = cssVar('--mtj-ink-2');
      Chart.defaults.borderColor = cssVar('--mtj-line');
      Object.assign(Chart.defaults.plugins.tooltip, {
        backgroundColor: cssVar('--mtj-ink'), titleColor: cssVar('--mtj-ground'), bodyColor: cssVar('--mtj-ground'),
        cornerRadius: 3, padding: 10,
      });
      this.chart = new Chart(this.canvas().nativeElement, {
        ...config,
        options: { responsive: true, maintainAspectRatio: false, ...config.options },
      });
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
