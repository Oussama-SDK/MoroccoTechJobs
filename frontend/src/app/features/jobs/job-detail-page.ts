import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { AiService } from '../../core/services/ai.service';
import { ApplicationsService } from '../../core/services/applications.service';
import { JobsService } from '../../core/services/jobs.service';
import { EmptyState } from '../../shared/components/empty-state';
import { MatchStar } from '../../shared/components/match-star';
import { t, tn } from '../../core/i18n/i18n';
import { contractLabel, experienceLabel, formatSalary, sourceColor, workModeLabel } from '../../shared/labels';
import { Job, JobMatch } from '../../shared/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-job-detail-page',
  imports: [RouterLink, MatButton, MatIcon, MatProgressBar, MatchStar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <a routerLink="/jobs" class="back subtle"><mat-icon aria-hidden="true">arrow_back</mat-icon>{{ 'detail.back' | t }}</a>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (notFound()) {
        <app-empty-state icon="link_off" [title]="'detail.notFoundTitle' | t" [message]="'detail.notFoundMsg' | t">
          <a mat-stroked-button routerLink="/jobs">{{ 'nav.jobs' | t }}</a>
        </app-empty-state>
      }

      @if (job(); as j) {
        <div class="layout">
          <article class="panel main">
            <header>
              <h1>{{ j.title }}</h1>
              <p class="company">{{ j.company?.name ?? ('common.companyNotListed' | t) }} <span class="muted">· {{ j.location ?? j.city }}</span></p>
              <div class="facts">
                @if (j.contract_type) { <span class="tag">{{ labels.contract(j.contract_type) }}</span> }
                @if (j.experience_level) { <span class="tag">{{ labels.experience(j.experience_level) }}</span> }
                <span class="tag" [class.tag-positive]="j.work_mode === 'remote'">{{ labels.workMode(j.work_mode) }}</span>
                @if (salary(); as s) { <span class="tag num">{{ s }}</span> }
                @if (j.category) { <span class="tag">{{ j.category }}</span> }
                @if (j.status === 'unverified') { <span class="tag">{{ 'detail.unverified' | t }}</span> }
              </div>
            </header>

            <div class="actions">
              <button mat-flat-button type="button" (click)="track()" [disabled]="tracking()">
                <mat-icon>add_task</mat-icon> {{ 'detail.track' | t }}
              </button>
              <button mat-stroked-button type="button" (click)="toggleSave()">
                <mat-icon [class.filled]="j.is_saved">{{ j.is_saved ? 'bookmark' : 'bookmark_add' }}</mat-icon>
                {{ (j.is_saved ? 'common.saved' : 'common.save') | t }}
              </button>
            </div>

            <h2>{{ 'detail.description' | t }}</h2>
            <div class="description">{{ j.description ?? ('detail.noDescription' | t) }}</div>

            <h2>{{ 'detail.skills' | t }}</h2>
            <div class="stack">
              @for (s of j.skills; track s) {
                <span class="skill" [class.skill-missing]="match() && match()!.missing_skills.includes(s)">{{ s }}</span>
              }
            </div>
          </article>

          <aside class="side">
            <section class="panel">
              <div class="score-head">
                <app-match-star [score]="match()?.score ?? j.match_score" [size]="64" />
                <div>
                  <h2>{{ 'detail.matchTitle' | t }}</h2>
                  <p class="subtle">
                    @if (match(); as m) { {{ 'detail.calculated' | t: { when: (m.created_at | relativeTime) } }} }
                    @else { {{ 'detail.scoreHelp' | t }} }
                  </p>
                </div>
              </div>

              @if (match(); as m) {
                <dl class="breakdown">
                  @for (row of breakdown(); track row.label) {
                    <div>
                      <dt>{{ row.label }} <span class="subtle">{{ row.weight }}</span></dt>
                      <dd><span class="meter"><span [style.width.%]="row.value"></span></span><span class="num">{{ row.value }}</span></dd>
                    </div>
                  }
                </dl>
                <p class="explanation">{{ m.explanation }}</p>
              }
              <button mat-stroked-button type="button" (click)="runMatch()" [disabled]="matching()" class="full">
                <mat-icon>auto_awesome</mat-icon> {{ (match() ? 'detail.recalc' : 'detail.calc') | t }}
              </button>
            </section>

            <section class="panel">
              <h2>{{ 'detail.whereTitle' | t }}</h2>
              <p class="subtle">{{ collectedFrom() }}</p>
              <ul class="sources">
                @for (s of j.sources; track s.source_id) {
                  <li [style.--stripe]="color(s.source_name)">
                    <div>
                      <b>{{ s.source_name }}</b>
                      <p class="subtle">{{ 'detail.seen' | t: { first: (s.first_seen_at | relativeTime), last: (s.last_seen_at | relativeTime) } }}</p>
                    </div>
                    @if (s.original_url) {
                      <a mat-button [href]="s.original_url" target="_blank" rel="noopener noreferrer nofollow">
                        {{ 'detail.open' | t }} <mat-icon iconPositionEnd>open_in_new</mat-icon>
                      </a>
                    }
                  </li>
                }
              </ul>
              <p class="subtle">{{ 'detail.published' | t: { when: (j.published_at | relativeTime) } }}</p>
            </section>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    .back { display: inline-flex; align-items: center; gap: 4px; text-decoration: none; margin-bottom: 16px; }
    .back mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
    .main { padding: 28px; }
    .main h1 { font-size: 1.9rem; max-width: 30ch; }
    .company { margin-top: 6px; font-weight: 600; font-size: 1.05rem; }
    .facts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; margin: 22px 0 28px; padding-bottom: 24px; border-bottom: 1px solid var(--mtj-line); }
    .main h2 { margin: 24px 0 10px; }
    .description { white-space: pre-line; max-width: 72ch; color: var(--mtj-ink); line-height: 1.65; }
    mat-icon.filled { font-variation-settings: 'FILL' 1; }
    .side { display: flex; flex-direction: column; gap: 20px; }
    .score-head { display: flex; gap: 14px; align-items: center; margin-bottom: 14px; }
    .breakdown { margin: 0 0 12px; display: flex; flex-direction: column; gap: 8px; }
    .breakdown div { display: grid; grid-template-columns: 1fr 1.2fr; align-items: center; gap: 10px; }
    dt { font-size: 0.9rem; }
    dd { margin: 0; display: flex; align-items: center; gap: 8px; }
    .meter { flex: 1; height: 6px; border-radius: 3px; background: var(--mtj-canvas); overflow: hidden; }
    .meter span { display: block; height: 100%; background: var(--mtj-saffron); }
    dd .num { width: 28px; text-align: right; font-size: 0.875rem; }
    .explanation { font-size: 0.9rem; color: var(--mtj-ink-2); margin-bottom: 14px; }
    .full { width: 100%; }
    .sources { list-style: none; padding: 0; margin: 12px 0; display: flex; flex-direction: column; gap: 10px; }
    .sources li { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-left: 12px; border-left: 3px solid var(--stripe); }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .main { padding: 20px; } }
  `,
})
export class JobDetailPage {
  private readonly jobsApi = inject(JobsService);
  private readonly ai = inject(AiService);
  private readonly applications = inject(ApplicationsService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);

  /** Route param :id, bound by withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly job = signal<Job | null>(null);
  protected readonly match = signal<JobMatch | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly matching = signal(false);
  protected readonly tracking = signal(false);

  protected readonly labels = { contract: contractLabel, experience: experienceLabel, workMode: workModeLabel };
  protected readonly color = sourceColor;

  protected readonly salary = computed(() => {
    const j = this.job();
    return j ? formatSalary(j.salary_min, j.salary_max, j.salary_currency) : null;
  });

  protected readonly collectedFrom = computed(() => tn('detail.collectedFrom', this.job()?.sources.length ?? 0));

  /** M = 0.50S + 0.20E + 0.15C + 0.15L (blueprint §12). */
  protected readonly breakdown = computed(() => {
    const b = this.match()?.breakdown;
    if (!b) return [];
    return [
      { label: t('detail.part.skills'), weight: '50%', value: b.skills },
      { label: t('detail.part.experience'), weight: '20%', value: b.experience },
      { label: t('detail.part.contract'), weight: '15%', value: b.contract },
      { label: t('detail.part.location'), weight: '15%', value: b.location },
    ];
  });

  constructor() {
    // Re-load when navigating between jobs without leaving the page (e.g. from a notification).
    effect(() => {
      const id = Number(this.id());
      this.loading.set(true);
      this.notFound.set(false);
      this.match.set(null);
      this.jobsApi.get(id).subscribe({
        next: (j) => {
          this.job.set(j);
          this.loading.set(false);
        },
        error: () => {
          this.job.set(null);
          this.notFound.set(true);
          this.loading.set(false);
        },
      });
    });
  }

  protected runMatch(): void {
    const j = this.job();
    if (!j) return;
    this.matching.set(true);
    this.ai.match(j.id).subscribe({
      next: (m) => {
        this.match.set(m);
        this.job.set({ ...j, match_score: m.score });
        this.matching.set(false);
      },
      error: (err) => {
        this.matching.set(false);
        this.snack.open(apiErrorMessage(err, t('detail.matchFailed')), t('common.dismiss'), { duration: 5000 });
      },
    });
  }

  protected toggleSave(): void {
    const j = this.job();
    if (!j) return;
    this.job.set({ ...j, is_saved: !j.is_saved });
    this.jobsApi.toggle(j).subscribe({ error: () => this.job.set(j) });
  }

  protected track(): void {
    const j = this.job();
    if (!j) return;
    this.tracking.set(true);
    this.applications.create({ job_id: j.id, status: 'SAVED' }).subscribe({
      next: () => {
        this.tracking.set(false);
        this.snack
          .open(t('detail.tracked'), t('common.openBoard'), { duration: 4000 })
          .onAction()
          .subscribe(() => this.router.navigate(['/applications']));
      },
      error: (err) => {
        this.tracking.set(false);
        this.snack.open(apiErrorMessage(err, t('detail.trackFailed')), t('common.dismiss'), { duration: 4000 });
      },
    });
  }
}
