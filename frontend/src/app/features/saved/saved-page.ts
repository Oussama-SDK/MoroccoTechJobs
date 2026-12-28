import { Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { JobsService } from '../../core/services/jobs.service';
import { EmptyState } from '../../shared/components/empty-state';
import { JobRow } from '../../shared/components/job-row';
import { t } from '../../core/i18n/i18n';
import { Job } from '../../shared/models';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-saved-page',
  imports: [RouterLink, MatButton, MatProgressBar, JobRow, EmptyState, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.saved' | t }}</h1>
          <p>{{ 'saved.intro' | t }}</p>
        </div>
      </header>
      <section class="panel list">
        @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
        @for (job of jobs(); track job.id) {
          <app-job-row [job]="job" (toggleSave)="unsave($event)" />
        } @empty {
          @if (!loading()) {
            <app-empty-state icon="bookmarks" [title]="'saved.emptyTitle' | t" [message]="'saved.emptyMsg' | t">
              <a mat-flat-button routerLink="/jobs">{{ 'nav.jobs' | t }}</a>
            </app-empty-state>
          }
        }
      </section>
    </div>
  `,
  styles: `.list { padding: 0; overflow: hidden; }`,
})
export class SavedPage {
  private readonly api = inject(JobsService);
  private readonly snack = inject(MatSnackBar);
  protected readonly jobs = signal<Job[]>([]);
  protected readonly loading = signal(true);

  constructor() {
    this.api.saved().subscribe({
      next: (r) => {
        this.jobs.set(r.data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  /** Removing from this page offers an undo, since the row disappears. */
  protected unsave(job: Job): void {
    const before = this.jobs();
    this.jobs.update((l) => l.filter((j) => j.id !== job.id));
    this.api.unsave(job.id).subscribe({
      next: () =>
        this.snack
          .open(t('common.jobUnsaved'), t('common.undo'), { duration: 5000 })
          .onAction()
          .subscribe(() => this.api.save(job.id).subscribe(() => this.jobs.set(before))),
      error: () => this.jobs.set(before),
    });
  }
}
