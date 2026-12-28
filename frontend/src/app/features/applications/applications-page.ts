import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { ApplicationsService } from '../../core/services/applications.service';
import { EmptyState } from '../../shared/components/empty-state';
import { t } from '../../core/i18n/i18n';
import { applicationStatusLabel } from '../../shared/labels';
import { APPLICATION_STATUSES, Application, ApplicationStatus } from '../../shared/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { ApplicationDialog, ApplicationDialogResult } from './application-dialog';
import { canMoveTo } from './application-rules';

@Component({
  selector: 'app-applications-page',
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, RouterLink, MatButton, MatIcon, MatProgressBar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page wide">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.applications' | t }}</h1>
          <p>{{ 'apps.intro' | t }}</p>
        </div>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (!loading() && applications().length === 0) {
        <app-empty-state icon="view_kanban" [title]="'apps.emptyTitle' | t" [message]="'apps.emptyMsg' | t">
          <a mat-flat-button routerLink="/jobs">{{ 'nav.jobs' | t }}</a>
        </app-empty-state>
      } @else {
        <div class="board" cdkDropListGroup>
          @for (col of columns(); track col.status) {
            <section class="column" [class.closed]="col.status === 'REJECTED' || col.status === 'WITHDRAWN'">
              <h2>{{ col.label }} <span class="count num">{{ col.items.length }}</span></h2>
              <div
                class="drop"
                cdkDropList
                [cdkDropListData]="col.status"
                (cdkDropListDropped)="drop($event)"
                [attr.aria-label]="'apps.column' | t: { label: col.label }"
              >
                @for (app of col.items; track app.id) {
                  <button type="button" class="card" cdkDrag [cdkDragData]="app" (click)="edit(app)">
                    <span class="title">{{ app.job.title }}</span>
                    <span class="company">{{ app.job.company?.name }} · {{ app.job.city }}</span>
                    @if (app.interview_date && col.status === 'INTERVIEW') {
                      <span class="when"><mat-icon aria-hidden="true">event</mat-icon>{{ app.interview_date | relativeTime }}</span>
                    }
                    @if (app.notes) { <span class="notes">{{ app.notes }}</span> }
                    <span class="subtle">{{ 'apps.updated' | t: { when: (app.updated_at | relativeTime) } }}</span>
                  </button>
                }
              </div>
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .wide { max-width: none; }
    .board {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(230px, 1fr);
      gap: 12px;
      overflow-x: auto;
      padding-bottom: 12px;
      align-items: start;
    }
    .column { background: var(--mtj-surface); border: 1px solid var(--mtj-line); border-radius: var(--mtj-radius-m); padding: 12px; }
    .column.closed { background: transparent; border-style: dashed; }
    .column h2 { font-size: 0.95rem; display: flex; justify-content: space-between; margin: 2px 4px 10px; }
    .count { color: var(--mtj-ink-3); font-weight: 600; }
    .drop { min-height: 80px; display: flex; flex-direction: column; gap: 8px; }
    .card {
      all: unset; box-sizing: border-box;
      display: flex; flex-direction: column; gap: 4px;
      padding: 12px; border-radius: var(--mtj-radius-s);
      background: var(--mtj-canvas); border: 1px solid var(--mtj-line);
      cursor: grab; font-size: 0.9rem;
    }
    .card:hover { border-color: var(--mtj-majorelle); }
    .card:focus-visible { outline: 2px solid var(--mtj-majorelle); }
    .title { font-weight: 650; color: var(--mtj-ink); }
    .company { color: var(--mtj-ink-2); }
    .when { display: inline-flex; align-items: center; gap: 4px; color: var(--mtj-saffron-ink); font-weight: 600; }
    .when mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .notes { color: var(--mtj-ink-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .cdk-drag-preview { box-shadow: 0 8px 24px rgba(26, 31, 61, 0.18); border-radius: var(--mtj-radius-s); }
    .cdk-drag-placeholder { opacity: 0.35; }
    .cdk-drag-animating, .cdk-drop-list-dragging .card:not(.cdk-drag-placeholder) { transition: transform 200ms ease; }
  `,
})
export class ApplicationsPage {
  private readonly api = inject(ApplicationsService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  protected readonly applications = signal<Application[]>([]);
  protected readonly loading = signal(true);

  protected readonly columns = computed(() =>
    APPLICATION_STATUSES.map((status) => ({
      status,
      label: applicationStatusLabel(status),
      items: this.applications()
        .filter((a) => a.status === status)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
    })),
  );

  constructor() {
    this.api.list().subscribe({
      next: (list) => {
        this.applications.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected drop(event: CdkDragDrop<ApplicationStatus>): void {
    const app = event.item.data as Application;
    const to = event.container.data;
    const from = app.status;
    if (from === to) return;
    if (!canMoveTo(from, to)) {
      this.snack.open(t('apps.cantMove', { from: applicationStatusLabel(from), to: applicationStatusLabel(to) }), undefined, {
        duration: 3000,
      });
      return;
    }
    this.patch(app.id, { status: to, updated_at: new Date().toISOString() });
    this.api.update(app.id, { status: to }).subscribe({
      next: (saved) => this.replace(saved),
      error: (err) => {
        this.patch(app.id, { status: from, updated_at: app.updated_at });
        this.snack.open(apiErrorMessage(err, t('apps.updateFailed')), t('common.dismiss'), { duration: 4000 });
      },
    });
  }

  protected edit(app: Application): void {
    this.dialog
      .open<ApplicationDialog, Application, ApplicationDialogResult>(ApplicationDialog, { data: app, width: '520px', maxWidth: '94vw' })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        if (result.action === 'delete') {
          this.applications.update((l) => l.filter((a) => a.id !== app.id));
          this.api.delete(app.id).subscribe({ next: () => this.snack.open(t('apps.deleted'), undefined, { duration: 2500 }) });
        } else {
          this.api.update(app.id, result.changes).subscribe({
            next: (saved) => {
              this.replace(saved);
              this.snack.open(t('apps.saved'), undefined, { duration: 2500 });
            },
            error: (err) => this.snack.open(apiErrorMessage(err), t('common.dismiss'), { duration: 4000 }),
          });
        }
      });
  }

  private patch(id: number, changes: Partial<Application>): void {
    this.applications.update((l) => l.map((a) => (a.id === id ? { ...a, ...changes } : a)));
  }

  private replace(saved: Application): void {
    this.applications.update((l) => l.map((a) => (a.id === saved.id ? saved : a)));
  }
}
