import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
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
import { MatchStar } from '../../shared/components/match-star';
import { t } from '../../core/i18n/i18n';
import { applicationStatusLabel } from '../../shared/labels';
import { AnalyticsOverview, Application, Job } from '../../shared/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink, MatButton, MatProgressBar, JobRow, MatchStar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ greeting() }}@if (firstName()) {, {{ firstName() }}}</h1>
          @if (overview(); as o) {
            <p>{{ 'dash.summary' | t: { new: o.new_this_week, sources: o.active_sources, apps: o.applications_in_progress } }}</p>
          }
        </div>
        <a mat-flat-button routerLink="/jobs">{{ 'dash.searchAll' | t }}</a>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      <div class="grid">
        <section class="panel latest" aria-labelledby="latest-h">
          <div class="panel-head">
            <h2 id="latest-h">{{ 'dash.newest' | t }}</h2>
            <a routerLink="/jobs" class="subtle">{{ 'dash.seeAll' | t }}</a>
          </div>
          <div class="list">
            @for (job of latest(); track job.id) {
              <app-job-row [job]="job" [compact]="true" (toggleSave)="toggleSave($event)" />
            } @empty {
              @if (!loading()) { <app-empty-state icon="inbox" [title]="'dash.noJobsTitle' | t" [message]="'dash.noJobsMsg' | t" /> }
            }
          </div>
        </section>

        <aside class="side">
          <section class="panel" aria-labelledby="best-h">
            <div class="panel-head">
              <h2 id="best-h">{{ 'dash.bestMatches' | t }}</h2>
            </div>
            <ol class="matches">
              @for (job of featured(); track job.id) {
                <li>
                  <app-match-star [score]="job.match_score" [size]="34" />
                  <div>
                    <a [routerLink]="['/jobs', job.id]">{{ job.title }}</a>
                    <p class="subtle">{{ job.company?.name }} · {{ job.city }}</p>
                  </div>
                </li>
              } @empty {
                <p class="muted">{{ 'dash.uploadPrompt' | t }} <a routerLink="/ai-matching">{{ 'dash.uploadCv' | t }}</a></p>
              }
            </ol>
          </section>

          <section class="panel" aria-labelledby="pipe-h">
            <div class="panel-head">
              <h2 id="pipe-h">{{ 'dash.yourApps' | t }}</h2>
              <a routerLink="/applications" class="subtle">{{ 'common.openBoard' | t }}</a>
            </div>
            <ul class="pipeline">
              @for (stage of pipeline(); track stage.label) {
                <li>
                  <span>{{ stage.label }}</span>
                  <span class="bar" [style.width.%]="stage.share"></span>
                  <span class="num">{{ stage.count }}</span>
                </li>
              }
            </ul>
            @if (nextInterview(); as app) {
              <p class="interview">
                {{ 'dash.nextInterview' | t }} <a [routerLink]="['/jobs', app.job.id]">{{ app.job.title }}</a>,
                {{ app.interview_date | relativeTime }}
              </p>
            }
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .latest { padding: 20px 0 0; overflow: hidden; }
    .latest .panel-head { padding: 0 20px; }
    .list :last-child app-job-row ::ng-deep .row { border-bottom: 0; }
    .side { display: flex; flex-direction: column; gap: 20px; }
    .matches { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .matches li { display: flex; gap: 12px; align-items: center; }
    .matches a { font-weight: 600; color: var(--mtj-ink); text-decoration: none; }
    .matches a:hover { color: var(--mtj-majorelle); text-decoration: underline; }
    .pipeline { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
    .pipeline li { display: grid; grid-template-columns: 110px 1fr 28px; align-items: center; gap: 10px; font-size: 0.9rem; }
    .pipeline .bar { height: 8px; min-width: 2px; border-radius: 4px; background: var(--mtj-majorelle); }
    .pipeline .num { text-align: right; font-weight: 600; }
    .interview { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--mtj-line); font-size: 0.9rem; }
    @media (max-width: 1000px) { .grid { grid-template-columns: 1fr; } }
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

  protected readonly firstName = computed(() => (this.auth.user()?.name ?? '').split(' ')[0]);
  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return t(h < 12 ? 'dash.morning' : h < 18 ? 'dash.afternoon' : 'dash.evening');
  });

  /** Active stages only; rejected/withdrawn are history, not pipeline. */
  protected readonly pipeline = computed(() => {
    const stages = ['SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'TECHNICAL_TEST', 'OFFER'] as const;
    const apps = this.applications();
    const max = Math.max(1, ...stages.map((s) => apps.filter((a) => a.status === s).length));
    return stages.map((s) => {
      const count = apps.filter((a) => a.status === s).length;
      return { label: applicationStatusLabel(s), count, share: (count / max) * 100 };
    });
  });

  protected readonly nextInterview = computed(() =>
    this.applications()
      .filter((a) => a.interview_date && new Date(a.interview_date) > new Date())
      .sort((a, b) => a.interview_date!.localeCompare(b.interview_date!))[0],
  );

  constructor() {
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
