import { Component, computed, inject, signal } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { ChartConfiguration, ChartType } from 'chart.js';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ThemeService } from '../../core/services/theme.service';
import { ChartView, cssVar } from '../../shared/components/chart';
import { lang, locale, t, tn } from '../../core/i18n/i18n';
import { EXPERIENCE_LEVELS, enumLabel, sourceColor } from '../../shared/labels';
import { AnalyticsOverview, LabelCount, TimePoint } from '../../shared/models';
import { TPipe } from '../../shared/pipes/t.pipe';

type Config = ChartConfiguration<ChartType>;

interface Data {
  overview: AnalyticsOverview;
  overTime: TimePoint[];
  skills: LabelCount[];
  cities: LabelCount[];
  sources: LabelCount[];
  experience: LabelCount[];
  workMode: LabelCount[];
  categories: LabelCount[];
  companies: LabelCount[];
}

/** 7-day trailing average smooths the day-of-week pattern of job postings. */
function rollingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 10) / 10;
  });
}

@Component({
  selector: 'app-analytics-page',
  imports: [ChartView, MatProgressBar, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'market.title' | t }}</h1>
          @if (data(); as d) {
            <p>
              {{ 'market.summary' | t: { total: d.overview.total_jobs, companies: d.overview.companies_hiring, adverts: d.overview.source_advertisements } }}
            </p>
          }
        </div>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (data(); as d) {
        <div class="grid">
          <section class="panel span-2">
            <div class="panel-head">
              <h2>{{ 'market.perDay' | t }}</h2>
              <span class="subtle">{{ 'market.perDaySub' | t }}</span>
            </div>
            <app-chart [config]="trendChart()!" [height]="240" [label]="'market.perDayLabel' | t" />
          </section>

          <section class="panel">
            <div class="panel-head"><h2>{{ 'market.skills' | t }}</h2></div>
            <app-chart [config]="skillsChart()!" [height]="340" [label]="'market.skills' | t" />
          </section>

          <section class="panel">
            <div class="panel-head"><h2>{{ 'market.cities' | t }}</h2></div>
            <app-chart [config]="citiesChart()!" [height]="340" [label]="'market.cities' | t" />
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>{{ 'market.sources' | t }}</h2>
              <span class="subtle">{{ 'market.sourcesSub' | t }}</span>
            </div>
            <app-chart [config]="sourcesChart()!" [height]="240" [label]="'market.sources' | t" />
          </section>

          <section class="panel">
            <div class="panel-head"><h2>{{ 'market.experience' | t }}</h2></div>
            <app-chart [config]="experienceChart()!" [height]="240" [label]="'market.experienceLabel' | t" />
          </section>

          <section class="panel">
            <div class="panel-head"><h2>{{ 'market.workMode' | t }}</h2></div>
            <ul class="bars">
              @for (row of d.workMode; track row.label) {
                <li><span>{{ workModeName(row.label) }}</span><span class="bar" [style.width.%]="share(row.count, d.workMode)"></span><span class="num">{{ row.count }}</span></li>
              }
            </ul>
            <div class="panel-head second"><h2>{{ 'market.categories' | t }}</h2></div>
            <ul class="bars">
              @for (row of d.categories; track row.label) {
                <li><span>{{ row.label }}</span><span class="bar" [style.width.%]="share(row.count, d.categories)"></span><span class="num">{{ row.count }}</span></li>
              }
            </ul>
          </section>

          <section class="panel">
            <div class="panel-head"><h2>{{ 'market.companies' | t }}</h2></div>
            <ol class="companies">
              @for (row of d.companies; track row.label) {
                <li><span>{{ row.label }}</span><span class="num subtle">{{ jobsCount(row.count) }}</span></li>
              }
            </ol>
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    .span-2 { grid-column: span 2; }
    .second { margin-top: 20px; }
    .bars { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .bars li { display: grid; grid-template-columns: 120px 1fr 32px; gap: 10px; align-items: center; font-size: 0.9rem; }
    .bars .bar { height: 8px; min-width: 2px; border-radius: 4px; background: var(--mtj-majorelle); }
    .bars .num { text-align: right; font-weight: 600; }
    .companies { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
    .companies li span:first-child { font-weight: 550; }
    .companies li { padding-left: 4px; }
    .companies li > span { display: inline-block; }
    .companies li .num { float: right; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } .span-2 { grid-column: auto; } }
  `,
})
export class AnalyticsPage {
  private readonly api = inject(AnalyticsService);
  private readonly theme = inject(ThemeService);
  protected readonly data = signal<Data | null>(null);
  protected readonly loading = signal(true);

  constructor() {
    forkJoin({
      overview: this.api.overview(),
      overTime: this.api.overTime(60),
      skills: this.api.topSkills(12),
      cities: this.api.byCity(),
      sources: this.api.bySource(),
      experience: this.api.byExperience(),
      workMode: this.api.byWorkMode(),
      categories: this.api.byCategory(),
      companies: this.api.topCompanies(8),
    }).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  /** Work-mode rows arrive as raw values ('remote'); label them in the active language. */
  protected workModeName(value: string): string {
    return enumLabel('workMode', value);
  }

  protected jobsCount(count: number): string {
    return tn('market.jobs', count);
  }

  protected share(count: number, rows: LabelCount[]): number {
    return (count / Math.max(1, ...rows.map((r) => r.count))) * 100;
  }

  private readonly noLegend = { plugins: { legend: { display: false } } };
  private readonly gridless = { grid: { display: false } };

  protected readonly trendChart = computed<Config | null>(() => {
    this.theme.effective(); // dependency: rebuild with the new CSS colours when the theme changes
    const d = this.data();
    if (!d) return null;
    const counts = d.overTime.map((p) => p.count);
    return {
      type: 'bar',
      data: {
        labels: d.overTime.map((p) => new Date(p.date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })),
        datasets: [
          { type: 'bar', label: t('market.newJobs'), data: counts, backgroundColor: cssVar('--mtj-majorelle-soft'), borderRadius: 2 },
          { type: 'line', label: t('market.average'), data: rollingAverage(counts), borderColor: cssVar('--mtj-majorelle'), borderWidth: 2, pointRadius: 0, tension: 0.35 },
        ],
      },
      options: {
        plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 12 } } },
        scales: { x: { ...this.gridless, ticks: { maxTicksLimit: 10 } }, y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    } as Config;
  });

  protected readonly skillsChart = computed<Config | null>(() => {
    this.theme.effective(); // dependency: rebuild with the new CSS colours when the theme changes
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.skills.map((s) => s.label),
        datasets: [{ data: d.skills.map((s) => s.count), backgroundColor: cssVar('--mtj-majorelle'), borderRadius: 3, barThickness: 16 }],
      },
      options: { indexAxis: 'y', ...this.noLegend, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: this.gridless } },
    } as Config;
  });

  protected readonly citiesChart = computed<Config | null>(() => {
    this.theme.effective(); // dependency: rebuild with the new CSS colours when the theme changes
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.cities.map((s) => s.label),
        datasets: [{ data: d.cities.map((s) => s.count), backgroundColor: cssVar('--mtj-cedar'), borderRadius: 3, barThickness: 16 }],
      },
      options: { indexAxis: 'y', ...this.noLegend, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: this.gridless } },
    } as Config;
  });

  protected readonly sourcesChart = computed<Config | null>(() => {
    this.theme.effective(); // dependency: rebuild with the new CSS colours when the theme changes
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.sources.map((s) => s.label),
        datasets: [{ data: d.sources.map((s) => s.count), backgroundColor: d.sources.map((s) => sourceColor(s.label)), borderRadius: 3 }],
      },
      options: { ...this.noLegend, scales: { x: this.gridless, y: { beginAtZero: true, ticks: { precision: 0 } } } },
    } as Config;
  });

  protected readonly experienceChart = computed<Config | null>(() => {
    this.theme.effective(); // dependency: rebuild with the new CSS colours when the theme changes
    const d = this.data();
    if (!d) return null;
    // Rows arrive as raw values ('junior'): sort by career order, then label in the active language.
    lang(); // dependency: relabel on a language switch
    const order: readonly string[] = EXPERIENCE_LEVELS;
    const rows = [...d.experience].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
    return {
      type: 'doughnut',
      data: {
        labels: rows.map((r) => enumLabel('experience', r.label)),
        datasets: [{
          data: rows.map((r) => r.count),
          backgroundColor: [cssVar('--mtj-saffron'), cssVar('--mtj-majorelle'), cssVar('--mtj-cedar'), cssVar('--mtj-ink-2')],
          borderColor: cssVar('--mtj-surface'),
          borderWidth: 2,
        }],
      },
      options: { cutout: '62%', plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } } },
    } as Config;
  });
}
