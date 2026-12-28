import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { AiService } from '../../core/services/ai.service';
import { JobsService } from '../../core/services/jobs.service';
import { EmptyState } from '../../shared/components/empty-state';
import { JobRow } from '../../shared/components/job-row';
import { MatchStar } from '../../shared/components/match-star';
import { Cv, Job, JobMatch } from '../../shared/models';
import { t, tn } from '../../core/i18n/i18n';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

const MAX_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-ai-matching-page',
  imports: [RouterLink, MatButton, MatIcon, MatProgressBar, JobRow, MatchStar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.matching' | t }}</h1>
          <p>{{ 'ai.intro' | t }}</p>
        </div>
      </header>

      <div class="grid">
        <section class="panel">
          <h2>{{ 'ai.yourCv' | t }}</h2>
          <label
            class="drop"
            [class.over]="dragOver()"
            (dragover)="$event.preventDefault(); dragOver.set(true)"
            (dragleave)="dragOver.set(false)"
            (drop)="onDrop($event)"
          >
            <input type="file" accept="application/pdf" (change)="onPick($event)" hidden />
            <mat-icon aria-hidden="true">upload_file</mat-icon>
            <span><b>{{ 'ai.choose' | t }}</b> {{ 'ai.orDrop' | t }}</span>
            <span class="subtle">{{ 'ai.limit' | t }}</span>
          </label>
          @if (uploading()) { <mat-progress-bar mode="indeterminate" /> }
          @if (uploadError()) { <p class="error" role="alert">{{ uploadError() }}</p> }

          <ul class="cvs">
            @for (cv of cvs(); track cv.id) {
              <li [class.active]="cv.is_active">
                <div class="cv-head">
                  <mat-icon aria-hidden="true">description</mat-icon>
                  <div>
                    <b>{{ cv.original_filename }}</b>
                    <p class="subtle">{{ 'ai.uploaded' | t: { when: (cv.created_at | relativeTime) } }}{{ cv.is_active ? ('ai.inUse' | t) : '' }}</p>
                  </div>
                </div>
                @if (cv.analyzed) {
                  <div class="stack">@for (s of cv.skills; track s) { <span class="skill">{{ s }}</span> }</div>
                } @else {
                  <button mat-stroked-button type="button" (click)="analyze(cv)" [disabled]="analyzingId() === cv.id">
                    <mat-icon>auto_awesome</mat-icon> {{ 'ai.extract' | t }}
                  </button>
                }
              </li>
            }
          </ul>
        </section>

        <section class="panel recs">
          <div class="panel-head">
            <h2>{{ 'ai.recommended' | t }}</h2>
            <a routerLink="/jobs" [queryParams]="{ sort: 'match_score', direction: 'desc' }" class="subtle">{{ 'ai.allByMatch' | t }}</a>
          </div>
          @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
          @for (job of recommendations(); track job.id) {
            <app-job-row [job]="job" [compact]="true" (toggleSave)="toggleSave($event)" />
          } @empty {
            @if (!loading()) {
              <app-empty-state icon="auto_awesome" [title]="'ai.emptyTitle' | t" [message]="'ai.emptyMsg' | t" />
            }
          }
        </section>
      </div>

      <section class="panel history">
        <h2>{{ 'ai.history' | t }}</h2>
        @if (matches().length) {
          <table>
            <thead>
              <tr>
                <th scope="col">{{ 'ai.col.score' | t }}</th>
                <th scope="col">{{ 'ai.col.job' | t }}</th>
                <th scope="col">{{ 'ai.col.matched' | t }}</th>
                <th scope="col">{{ 'ai.col.missing' | t }}</th>
                <th scope="col">{{ 'ai.col.when' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (m of matches(); track m.id) {
                <tr>
                  <td><app-match-star [score]="m.score" [size]="34" /></td>
                  <td><a [routerLink]="['/jobs', m.job.id]">{{ m.job.title }}</a><p class="subtle">{{ m.job.company?.name }}</p></td>
                  <td><div class="stack">@for (s of m.matched_skills; track s) { <span class="skill">{{ s }}</span> }</div></td>
                  <td><div class="stack">@for (s of m.missing_skills; track s) { <span class="skill skill-missing">{{ s }}</span> } @empty { <span class="subtle">{{ 'common.none' | t }}</span> }</div></td>
                  <td class="subtle nowrap">{{ m.created_at | relativeTime }}</td>
                </tr>
              }
            </tbody>
          </table>
          @if (topGaps().length) {
            <p class="gaps">
              {{ 'ai.gapsBefore' | t }} <b>{{ topGaps().join(', ') }}</b>. {{ 'ai.gapsAfter' | t }}
            </p>
          }
        } @else {
          <p class="muted">{{ 'ai.historyEmpty' | t }}</p>
        }
      </section>
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: 380px minmax(0, 1fr); gap: 20px; align-items: start; }
    .drop {
      display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
      margin: 14px 0; padding: 24px 16px;
      border: 1.5px dashed var(--mtj-ink-3); border-radius: var(--mtj-radius-m);
      cursor: pointer;
    }
    .drop:hover, .drop.over { border-color: var(--mtj-majorelle); background: var(--mtj-majorelle-soft); }
    .drop mat-icon { width: 32px; height: 32px; font-size: 32px; color: var(--mtj-majorelle); }
    .error { color: var(--mtj-danger); margin: 8px 0; }
    .cvs { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 12px; }
    .cvs li { padding: 12px; border: 1px solid var(--mtj-line); border-radius: var(--mtj-radius-s); display: flex; flex-direction: column; gap: 10px; }
    .cvs li.active { border-color: var(--mtj-majorelle); }
    .cv-head { display: flex; gap: 10px; align-items: flex-start; }
    .cv-head mat-icon { color: var(--mtj-ink-3); }
    .recs { padding: 20px 0 0; overflow: hidden; }
    .recs .panel-head { padding: 0 20px; }
    .history { margin-top: 20px; overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 0.9rem; }
    th { text-align: left; font-weight: 600; color: var(--mtj-ink-2); padding: 8px; border-bottom: 1px solid var(--mtj-line); }
    td { padding: 10px 8px; border-bottom: 1px solid var(--mtj-line); vertical-align: middle; }
    td a { font-weight: 600; color: var(--mtj-ink); }
    .nowrap { white-space: nowrap; }
    .gaps { margin-top: 14px; }
    @media (max-width: 1000px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class AiMatchingPage {
  private readonly ai = inject(AiService);
  private readonly jobs = inject(JobsService);
  private readonly snack = inject(MatSnackBar);

  protected readonly cvs = signal<Cv[]>([]);
  protected readonly recommendations = signal<Job[]>([]);
  protected readonly matches = signal<JobMatch[]>([]);
  protected readonly loading = signal(true);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly analyzingId = signal<number | null>(null);
  protected readonly dragOver = signal(false);

  /** Most frequent missing skills across the match history: the skill-gap recommendation. */
  protected readonly topGaps = computed(() => {
    const counts = new Map<string, number>();
    for (const m of this.matches()) for (const s of m.missing_skills) counts.set(s, (counts.get(s) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s);
  });

  constructor() {
    this.load();
  }

  private load(): void {
    forkJoin({ cvs: this.ai.cvs(), recs: this.ai.recommendations(8), matches: this.ai.matches() }).subscribe({
      next: (r) => {
        this.cvs.set(r.cvs);
        this.recommendations.set(r.recs);
        this.matches.set(r.matches);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.upload(file);
    input.value = '';
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.upload(file);
  }

  /** Validate on the client for fast feedback; the server validates again. */
  private upload(file: File): void {
    this.uploadError.set(null);
    if (file.type !== 'application/pdf') return this.uploadError.set(t('ai.notPdf'));
    if (file.size > MAX_BYTES) return this.uploadError.set(t('ai.tooBig'));
    this.uploading.set(true);
    this.ai.uploadCv(file).subscribe({
      next: (cv) => {
        this.uploading.set(false);
        this.cvs.update((list) => [cv, ...list.map((c) => ({ ...c, is_active: false }))]);
        this.snack.open(t('ai.uploadedToast'), undefined, { duration: 4000 });
      },
      error: (err) => {
        this.uploading.set(false);
        this.uploadError.set(apiErrorMessage(err, t('ai.uploadFailed')));
      },
    });
  }

  protected analyze(cv: Cv): void {
    this.analyzingId.set(cv.id);
    this.ai.analyzeCv(cv.id).subscribe({
      next: (updated) => {
        this.analyzingId.set(null);
        this.cvs.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        this.snack.open(tn('ai.found', updated.skills.length), undefined, { duration: 3000 });
        this.load();
      },
      error: (err) => {
        this.analyzingId.set(null);
        this.snack.open(apiErrorMessage(err, t('ai.extractFailed')), t('common.dismiss'), { duration: 5000 });
      },
    });
  }

  protected toggleSave(job: Job): void {
    const flip = (saved: boolean) =>
      this.recommendations.update((l) => l.map((j) => (j.id === job.id ? { ...j, is_saved: saved } : j)));
    flip(!job.is_saved);
    this.jobs.toggle(job).subscribe({ error: () => flip(job.is_saved) });
  }
}
