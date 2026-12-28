import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { ApplicationsService } from '../../core/services/applications.service';
import { CityPlate } from '../../shared/components/city-plate';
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
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, RouterLink, MatButton, MatProgressBar, CityPlate, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.applications' | t }}</h1>
          <p>{{ 'apps.intro' | t }}</p>
        </div>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      @if (!loading() && applications().length === 0) {
        <app-empty-state [title]="'apps.emptyTitle' | t" [message]="'apps.emptyMsg' | t">
          <a mat-flat-button routerLink="/jobs">{{ 'nav.jobs' | t }}</a>
        </app-empty-state>
      } @else {
        <div class="board" cdkDropListGroup>
          @for (col of columns(); track col.status) {
            <section class="column" [class.closed]="col.closed" [class.empty]="!col.items.length">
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
                    <app-city-plate [city]="app.job.city" [remote]="app.job.work_mode === 'remote'" />
                    <span class="title">{{ app.job.title }}</span>
                    <span class="company">{{ app.job.company?.name }}</span>
                    @if (app.interview_date && col.status === 'INTERVIEW') {
                      <strong class="when">{{ app.interview_date | relativeTime }}</strong>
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
    /* Six live stages side by side; the two closed ones share the last column. */
    .board {
      display: grid; align-items: stretch; gap: 0 8px;
      grid-template-columns: repeat(7, minmax(172px, 1fr)); grid-template-rows: auto 1fr;
      overflow-x: auto; padding-bottom: 12px;
    }
    .column { grid-row: 1 / span 2; display: flex; flex-direction: column; background: var(--mtj-field); padding: 0 8px 8px; }
    .column.closed { grid-column: 7; background: none; box-shadow: inset 0 0 0 1px var(--mtj-line); }
    .column.closed:nth-last-child(2) { grid-row: 1; margin-bottom: 8px; }
    .column.closed:last-child { grid-row: 2; }
    .column h2 { display: flex; justify-content: space-between; margin: 0 -8px 8px; padding: 10px; font-size: 1.5rem; }
    .column.empty h2 { color: var(--mtj-ink-3); }
    .drop { flex: 1; min-height: 72px; display: flex; flex-direction: column; gap: 8px; }
    .cdk-drop-list-receiving { box-shadow: inset 0 0 0 2px var(--mtj-edge); }
    .cdk-drop-list-dragging { box-shadow: inset 0 0 0 2px var(--mtj-focus); }
    .card {
      all: unset; box-sizing: border-box;
      display: flex; flex-direction: column; gap: 2px;
      padding: 0 10px 10px; background: var(--mtj-ground); border: 1px solid var(--mtj-line); border-radius: var(--mtj-radius);
      cursor: grab; font-size: 1rem; line-height: 1.35; overflow-wrap: break-word;
    }
    /* The plate hangs from the top edge, flush left, like a tab on a file. */
    .card app-city-plate { align-self: flex-start; margin: -1px 0 8px -11px; font-size: 1.0625rem; }
    .card:hover { border-color: var(--mtj-ink); }
    .card:active { cursor: grabbing; border-color: var(--mtj-ink); }
    .card:focus-visible { outline: 3px solid var(--mtj-focus); outline-offset: 1px; }
    .title { font-weight: 700; color: var(--mtj-ink); }
    .company { color: var(--mtj-ink-2); }
    .when { color: var(--mtj-warning); }
    .notes { margin-top: 4px; color: var(--mtj-ink-2); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .card .subtle { margin-top: 4px; font-size: 0.9375rem; }
    .cdk-drag-preview { box-shadow: 0 10px 24px rgb(0 0 0 / 0.28); border-color: var(--mtj-ink); }
    .cdk-drag-placeholder { opacity: 0.35; }
    .cdk-drag-animating, .cdk-drop-list-dragging .card:not(.cdk-drag-placeholder) { transition: transform 180ms ease-out; }

    /* Phones: stages stack in order, and an empty stage shrinks to its heading. */
    @media (max-width: 720px) {
      .board { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; gap: 8px; }
      .column, .column.closed, .column.closed:nth-last-child(2), .column.closed:last-child { grid-column: 1; grid-row: auto; margin: 0; }
      .column.empty { padding-bottom: 0; }
      .column.empty h2 { margin-bottom: 0; }
      .column.empty .drop { min-height: 8px; }
    }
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
      closed: status === 'REJECTED' || status === 'WITHDRAWN',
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
