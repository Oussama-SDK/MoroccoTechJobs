import { Component, computed, inject, signal } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { ChartConfiguration, ChartType } from 'chart.js';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ThemeService } from '../../core/services/theme.service';
import { BarList } from '../../shared/components/bar-list';
import { ChartView, cssVar } from '../../shared/components/chart';
import { CityBand } from '../../shared/components/city-band';
import { locale, t, tn } from '../../core/i18n/i18n';
import { EXPERIENCE_LEVELS, enumLabel } from '../../shared/labels';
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
  imports: [BarList, ChartView, CityBand, MatProgressBar, TPipe],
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
        <section class="cities">
          <h2>{{ 'market.cities' | t }}</h2>
          <app-city-band [cities]="cities()" />
        </section>

        <section class="trend">
          <div class="head">
            <h2>{{ 'market.perDay' | t }}</h2>
            <p class="muted">{{ 'market.perDaySub' | t }}</p>
          </div>
          <app-chart [config]="trendChart()!" [height]="260" [label]="'market.perDayLabel' | t" />
        </section>

        <div class="columns">
          <section class="skills">
            <h2>{{ 'market.skills' | t }}</h2>
            <app-bar-list [rows]="d.skills" />
          </section>
          <section>
            <h2>{{ 'market.companies' | t }}</h2>
            <ol class="companies">
              @for (row of d.companies; track row.label) {
                <li><span>{{ row.label }}</span><span class="num subtle">{{ jobsCount(row.count) }}</span></li>
              }
            </ol>
          </section>
          <section>
            <h2>{{ 'market.categories' | t }}</h2>
            <app-bar-list [rows]="d.categories" />
          </section>
          <section>
            <h2>{{ 'market.experience' | t }}</h2>
            <app-bar-list [rows]="experience()" />
            <h2 class="second">{{ 'market.workMode' | t }}</h2>
            <app-bar-list [rows]="workModes()" />
          </section>
          <section>
            <h2>{{ 'market.sources' | t }}</h2>
            <app-bar-list [rows]="d.sources" />
            <p class="subtle note">{{ 'market.sourcesSub' | t }}</p>
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    h2 { margin-bottom: 14px; }
    .trend { margin-top: 56px; }
    .head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 16px; }
    /* Skills get the widest column and the full height: it's the list people act on. */
    .columns { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 56px 64px; margin-top: 64px; }
    .second { margin-top: 36px; }
    .note { margin-top: 10px; }
    .skills { grid-row: span 2; }
    .skills app-bar-list { display: block; }
    .companies { margin: 0; padding: 0; list-style: none; }
    .companies li { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; border-bottom: 1px solid var(--mtj-line); }
    .companies li span:first-child { font-weight: 600; }
    @media (max-width: 1080px) { .columns { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px; } }
    @media (max-width: 720px) { .columns { grid-template-columns: minmax(0, 1fr); } .skills { grid-row: auto; } }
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

  protected readonly cities = computed(() => (this.data()?.cities ?? []).map((c) => ({ city: c.label, count: c.count })));

  /** Rows arrive as raw values ('remote', 'junior'); label them in the active language. */
  protected readonly workModes = computed(() =>
    (this.data()?.workMode ?? []).map((r) => ({ label: enumLabel('workMode', r.label), count: r.count })),
  );

  /** In career order, not by size: the order is part of the information. */
  protected readonly experience = computed(() => {
    const order: readonly string[] = EXPERIENCE_LEVELS;
    return [...(this.data()?.experience ?? [])]
      .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label))
      .map((r) => ({ label: enumLabel('experience', r.label), count: r.count }));
  });

  protected jobsCount(count: number): string {
    return tn('market.jobs', count);
  }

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
          { type: 'bar', label: t('market.newJobs'), data: counts, backgroundColor: cssVar('--mtj-edge'), hoverBackgroundColor: cssVar('--mtj-ink-3') },
          { type: 'line', label: t('market.average'), data: rollingAverage(counts), borderColor: cssVar('--mtj-ink'), backgroundColor: cssVar('--mtj-ink'), borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 },
        ],
      },
      options: {
        plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 14, boxHeight: 10 } } },
        interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 10 } }, y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    } as Config;
  });
}
