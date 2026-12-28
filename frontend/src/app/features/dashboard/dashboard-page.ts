import { Component, computed, inject, signal } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ApplicationsService } from '../../core/services/applications.service';
import { AuthService } from '../../core/services/auth.service';
import { JobsService } from '../../core/services/jobs.service';
import { EmptyState } from '../../shared/components/empty-state';
import { JobRow } from '../../shared/components/job-row';
import { CityBand } from '../../shared/components/city-band';
import { MatchScore } from '../../shared/components/match-score';
import { cityColor } from '../../shared/city';
import { t, tn } from '../../core/i18n/i18n';
import { applicationStatusLabel } from '../../shared/labels';
import { AnalyticsOverview, Application, Job } from '../../shared/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, MatProgressBar, JobRow, CityBand, MatchScore, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="market">
        <h1>{{ cities().length ? title() : ('nav.dashboard' | t) }}</h1>
        @if (cities().length) { <app-city-band [cities]="cities()" /> }
        <p class="summary">
          {{ greeting() }}@if (firstName()) {, {{ firstName() }}}.
          @if (overview(); as o) {
            {{ 'dash.summary' | t: { new: o.new_this_week, sources: o.active_sources, apps: o.applications_in_progress } }}
          }
        </p>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      <div class="grid">
        <section aria-labelledby="latest-h">
          <div class="section-head">
            <h2 id="latest-h">{{ 'dash.newest' | t }}</h2>
            <a routerLink="/jobs">{{ 'dash.searchAll' | t }}</a>
          </div>
          @for (job of latest(); track job.id) {
            <app-job-row [job]="job" [compact]="true" (toggleSave)="toggleSave($event)" />
          } @empty {
            @if (!loading()) { <app-empty-state [title]="'dash.noJobsTitle' | t" [message]="'dash.noJobsMsg' | t" /> }
          }
        </section>

        <aside>
          <section aria-labelledby="pipe-h">
            <div class="section-head">
              <h2 id="pipe-h">{{ 'dash.yourApps' | t }}</h2>
              <a routerLink="/applications">{{ 'common.openBoard' | t }}</a>
            </div>
            @if (nextInterview(); as app) {
              <p class="interview">
                {{ 'dash.nextInterview' | t }} <a [routerLink]="['/jobs', app.job.id]">{{ app.job.title }}</a>,
                <strong>{{ app.interview_date | relativeTime }}</strong>
              </p>
            }
            <!-- One block per application, in the colour of its city. -->
            <ul class="pipeline">
              @for (stage of pipeline(); track stage.label) {
                <li [class.none]="!stage.apps.length">
                  <span>{{ stage.label }}</span>
                  <span class="blocks" aria-hidden="true">
                    @for (app of stage.apps; track app.id) { <i [style.background]="app.fill" [title]="app.title"></i> }
                  </span>
                  <span class="num">{{ stage.apps.length }}</span>
                </li>
              }
            </ul>
          </section>

          <section aria-labelledby="best-h">
            <div class="section-head"><h2 id="best-h">{{ 'dash.bestMatches' | t }}</h2></div>
            <ol class="matches">
              @for (job of featured(); track job.id) {
                <li>
                  <div>
                    <a [routerLink]="['/jobs', job.id]">{{ job.title }}</a>
                    <p class="subtle">{{ job.company?.name }}, {{ job.city }}</p>
                  </div>
                  <app-match-score [score]="job.match_score" />
                </li>
              } @empty {
                @if (!loading()) {
                  <li class="muted"><span>{{ 'dash.uploadPrompt' | t }} <a routerLink="/ai-matching">{{ 'dash.uploadCv' | t }}</a></span></li>
                }
              }
            </ol>
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .market { margin-bottom: 52px; }
    h1 { margin-bottom: 20px; }
    .summary { margin-top: 16px; max-width: 80ch; color: var(--mtj-ink-2); }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 348px; gap: 48px 64px; align-items: start; }
    aside { display: grid; gap: 48px; }

    .interview { padding: 12px 0; border-bottom: 1px solid var(--mtj-line); }
    .interview a { font-weight: 650; }
    .pipeline { list-style: none; margin: 0; padding: 0; }
    .pipeline li { display: grid; grid-template-columns: 124px 1fr 20px; align-items: center; gap: 10px; min-height: 36px; }
    .pipeline .none { color: var(--mtj-ink-3); }
    .blocks { display: flex; flex-wrap: wrap; gap: 3px; }
    .blocks i { width: 22px; height: 14px; }
    .pipeline .num { text-align: right; font-weight: 650; }

    .matches { list-style: none; margin: 0; padding: 0; }
    .matches li { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--mtj-line); }
    .matches div a { font-weight: 650; text-decoration: none; }
    .matches div a:hover { text-decoration: underline; }
    @media (max-width: 1080px) {
      .grid { grid-template-columns: minmax(0, 1fr); }
      aside { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    }
    @media (max-width: 720px) { .market { margin-bottom: 36px; } }
  `,
})
export class DashboardPage {
  private readonly jobs = inject(JobsService);
  private readonly analytics = inject(AnalyticsService);
  private readonly applicationsApi = inject(ApplicationsService);
  private readonly auth = inject(AuthService);
  private readonly snack = inject(MatSnackBar);

  protected readonly loading = signal(true);
  protected readonly latest = signal<Job[]>([]);
  protected readonly featured = signal<Job[]>([]);
  protected readonly overview = signal<AnalyticsOverview | null>(null);
  protected readonly applications = signal<Application[]>([]);
  protected readonly cities = signal<{ city: string; count: number }[]>([]);

  protected readonly title = computed(() => tn('dash.title', this.total()));
  private readonly total = signal(0);

  protected readonly firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);
  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return t(h < 12 ? 'dash.morning' : h < 18 ? 'dash.afternoon' : 'dash.evening');
  });

  /** Active stages only; rejected/withdrawn are history, not pipeline. */
  protected readonly pipeline = computed(() => {
    const stages = ['SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'TECHNICAL_TEST', 'OFFER'] as const;
    return stages.map((s) => ({
      label: applicationStatusLabel(s),
      apps: this.applications()
        .filter((a) => a.status === s)
        .map((a) => ({ id: a.id, title: a.job.title, fill: cityColor(a.job.city).fill })),
    }));
  });

  protected readonly nextInterview = computed(() =>
    this.applications()
      .filter((a) => a.interview_date && new Date(a.interview_date) > new Date())
      .sort((a, b) => a.interview_date!.localeCompare(b.interview_date!))[0],
  );

  constructor() {
    this.jobs.filters().subscribe((f) => this.cities.set(f.cities.map((c) => ({ city: c.value, count: c.count ?? 0 }))));
    this.jobs.search({ page: 1, per_page: 1 }).subscribe((r) => this.total.set(r.meta.total));

    forkJoin({
      latest: this.jobs.latest(8),
      featured: this.jobs.featured(5),
      overview: this.analytics.overview(),
      applications: this.applicationsApi.list(),
    }).subscribe({
      next: (r) => {
        this.latest.set(r.latest);
        this.featured.set(r.featured);
        this.overview.set(r.overview);
        this.applications.set(r.applications);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected toggleSave(job: Job): void {
    const flip = (saved: boolean) => this.latest.update((l) => l.map((j) => (j.id === job.id ? { ...j, is_saved: saved } : j)));
    flip(!job.is_saved);
    this.jobs.toggle(job).subscribe({
      next: (saved) => this.snack.open(t(saved ? 'common.jobSaved' : 'common.jobUnsaved'), undefined, { duration: 2000 }),
      error: () => flip(job.is_saved),
    });
  }
}
