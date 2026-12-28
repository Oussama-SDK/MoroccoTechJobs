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
import { MatchScore } from '../../shared/components/match-score';
import { cityColor } from '../../shared/city';
import { t, tn } from '../../core/i18n/i18n';
import { contractLabel, experienceLabel, formatSalary, workModeLabel } from '../../shared/labels';
import { Job, JobMatch } from '../../shared/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-job-detail-page',
  imports: [RouterLink, MatButton, MatIcon, MatProgressBar, MatchScore, EmptyState, RelativeTimePipe, TPipe],
  template: `
    @if (loading()) { <mat-progress-bar mode="indeterminate" class="progress" /> }

    @if (notFound()) {
      <div class="page">
        <app-empty-state [title]="'detail.notFoundTitle' | t" [message]="'detail.notFoundMsg' | t">
          <a mat-flat-button routerLink="/jobs">{{ 'nav.jobs' | t }}</a>
        </app-empty-state>
      </div>
    }

    @if (job(); as j) {
      <!-- The page wears the colour of the job's city. -->
      <header class="masthead" [style.--fill]="city().fill" [style.--on-fill]="city().ink">
        <div class="inner">
          <a routerLink="/jobs" class="back">{{ 'detail.back' | t }}</a>
          <h1>{{ j.title }}</h1>
          <p class="company">{{ j.company?.name ?? ('common.companyNotListed' | t) }}, {{ j.location ?? j.city }}</p>
          <div class="actions">
            <button mat-flat-button type="button" (click)="track()" [disabled]="tracking()">{{ 'detail.track' | t }}</button>
            <button mat-stroked-button type="button" (click)="toggleSave()" [attr.aria-pressed]="j.is_saved">
              <mat-icon [class.filled]="j.is_saved">bookmark</mat-icon>
              {{ (j.is_saved ? 'common.saved' : 'common.save') | t }}
            </button>
          </div>
        </div>
      </header>

      <div class="page">
        <dl class="facts">
          @for (f of facts(); track f.label) {
            <div><dt>{{ f.label }}</dt><dd class="num">{{ f.value }}</dd></div>
          }
        </dl>
        @if (j.status === 'unverified') { <p class="unverified">{{ 'detail.unverified' | t }}</p> }

        <div class="layout">
          <article>
            <h2>{{ 'detail.description' | t }}</h2>
            <div class="description">{{ j.description ?? ('detail.noDescription' | t) }}</div>

            <h2>{{ 'detail.skills' | t }}</h2>
            <ul class="skills">
              @for (s of j.skills; track s) {
                <li [class.missing]="match()?.missing_skills?.includes(s)">{{ s }}@if (match()?.missing_skills?.includes(s)) { <span>{{ 'detail.notInCv' | t }}</span> }</li>
              }
            </ul>
          </article>

          <aside>
            <section>
              <h2>{{ 'detail.matchTitle' | t }}</h2>
              <app-match-score [score]="match()?.score ?? j.match_score" [large]="true" />
              @if (match(); as m) {
                <dl class="breakdown">
                  @for (row of breakdown(); track row.label) {
                    <div>
                      <dt>{{ row.label }} <span class="subtle">{{ row.weight }}</span></dt>
                      <dd><span class="meter"><span [style.width.%]="row.value"></span></span><span class="num">{{ row.value }}</span></dd>
                    </div>
                  }
                </dl>
                <p>{{ m.explanation }}</p>
                <p class="subtle">{{ 'detail.calculated' | t: { when: (m.created_at | relativeTime) } }}</p>
              } @else {
                <p class="muted">{{ 'detail.scoreHelp' | t }}</p>
              }
              <button mat-stroked-button type="button" (click)="runMatch()" [disabled]="matching()">
                {{ (match() ? 'detail.recalc' : 'detail.calc') | t }}
              </button>
              @if (matching()) { <mat-progress-bar mode="indeterminate" /> }
            </section>

            <section>
              <h2>{{ 'detail.whereTitle' | t }}</h2>
              <p class="muted">{{ collectedFrom() }}</p>
              <ul class="sources">
                @for (s of j.sources; track s.source_id) {
                  <li>
                    <div>
                      <b>{{ s.source_name }}</b>
                      <p class="subtle">{{ 'detail.seen' | t: { first: (s.first_seen_at | relativeTime), last: (s.last_seen_at | relativeTime) } }}</p>
                    </div>
                    @if (s.original_url) {
                      <a mat-stroked-button [href]="s.original_url" target="_blank" rel="noopener noreferrer nofollow" [attr.aria-label]="('detail.open' | t) + ' ' + s.source_name">
                        {{ 'detail.open' | t }} <mat-icon iconPositionEnd>open_in_new</mat-icon>
                      </a>
                    }
                  </li>
                }
              </ul>
            </section>
          </aside>
        </div>
      </div>
    }
  `,
  styles: `
    .progress { position: absolute; }
    .masthead { background: var(--fill); color: var(--on-fill); }
    .inner { max-width: 1320px; margin: 0 auto; padding: 20px var(--mtj-gutter) 28px; }
    .back { font-weight: 600; }
    .masthead a:focus-visible, .masthead button:focus-visible { outline-color: var(--on-fill); }
    h1 { color: inherit; font-size: clamp(3rem, 1.6rem + 5.6vw, 6rem); line-height: 0.92; margin: 36px 0 12px; max-width: 32ch; }
    .company { font-size: 1.375rem; font-weight: 600; line-height: 1.3; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 28px; }
    .actions button {
      height: 44px;
      --mat-button-filled-container-color: var(--on-fill); --mat-button-filled-label-text-color: var(--fill);
      --mat-button-outlined-label-text-color: var(--on-fill); --mat-button-outlined-outline-color: var(--on-fill);
      --mat-button-outlined-state-layer-color: var(--on-fill); --mat-button-filled-state-layer-color: var(--fill);
    }
    mat-icon.filled { font-variation-settings: 'FILL' 1; }

    .page { padding-top: 0; }
    .facts { display: flex; flex-wrap: wrap; margin: 0; padding: 18px 0; gap: 14px 48px; border-bottom: 2px solid var(--mtj-ink); }
    .facts dt { color: var(--mtj-ink-3); font-size: 1rem; }
    .facts dd { margin: 0; font-size: 1.1875rem; font-weight: 700; }
    .unverified { margin-top: 16px; color: var(--mtj-warning); font-weight: 600; }

    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 48px 96px; align-items: start; margin-top: 40px; }
    article h2 { margin-bottom: 14px; }
    article h2 ~ h2 { margin-top: 44px; }
    .description { white-space: pre-line; max-width: 66ch; font-size: 1.125rem; line-height: 1.6; }
    .skills { list-style: none; margin: 0; padding: 0; max-width: 66ch; columns: 2; column-gap: 32px; }
    .skills li { padding: 7px 0; border-bottom: 1px solid var(--mtj-line); font-weight: 600; break-inside: avoid; }
    .skills .missing { color: var(--mtj-ink-3); font-weight: 400; }
    .skills .missing span { float: right; }

    aside, aside section { display: grid; gap: 14px; justify-items: start; }
    aside { gap: 48px; justify-items: stretch; }
    aside mat-progress-bar { margin-top: -8px; }
    app-match-score:empty { display: none; }
    .breakdown { margin: 0; width: 100%; display: grid; gap: 6px; }
    .breakdown div { display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 12px; }
    .breakdown dd { margin: 0; display: flex; align-items: center; gap: 10px; }
    .meter { flex: 1; height: 6px; background: var(--mtj-line); }
    .meter span { display: block; height: 100%; background: var(--mtj-ink); }
    .breakdown .num { width: 32px; text-align: right; }
    .sources { list-style: none; padding: 0; margin: 0; width: 100%; }
    .sources li { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 12px 0; border-top: 1px solid var(--mtj-line); }
    .sources a { flex: none; }
    @media (max-width: 1000px) { .layout { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 720px) { h1 { margin-top: 24px; } .facts { gap: 12px 32px; } .skills { columns: 1; } }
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

  protected readonly city = computed(() => cityColor(this.job()?.city));

  protected readonly salary = computed(() => {
    const j = this.job();
    return j ? formatSalary(j.salary_min, j.salary_max, j.salary_currency) : null;
  });

  /** What a candidate checks first. Facts the advert doesn't give are left out, not shown empty. */
  protected readonly facts = computed(() => {
    const j = this.job();
    if (!j) return [];
    const relative = new RelativeTimePipe();
    return [
      { label: t('search.contract'), value: j.contract_type && contractLabel(j.contract_type) },
      { label: t('common.experience'), value: j.experience_level && experienceLabel(j.experience_level) },
      { label: t('search.workMode'), value: workModeLabel(j.work_mode) },
      { label: t('detail.salary'), value: this.salary() },
      { label: t('detail.category'), value: j.category },
      { label: t('detail.publishedLabel'), value: j.published_at && relative.transform(j.published_at) },
    ].filter((f) => f.value);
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
