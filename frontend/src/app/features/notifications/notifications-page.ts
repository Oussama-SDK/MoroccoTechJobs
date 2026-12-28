import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { NotificationsService } from '../../core/services/notifications.service';
import { EmptyState } from '../../shared/components/empty-state';
import { AppNotification } from '../../shared/models';
import { tn } from '../../core/i18n/i18n';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

@Component({
  selector: 'app-notifications-page',
  imports: [RouterLink, MatButton, MatProgressBar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.notifications' | t }}</h1>
          <p>{{ 'notif.intro' | t }} <a routerLink="/settings">{{ 'nav.settings' | t }}</a>.</p>
        </div>
        <button mat-stroked-button type="button" (click)="markAll()" [disabled]="service.unreadCount() === 0">{{ 'notif.markAll' | t }}</button>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      <section class="list">
        @for (n of service.items(); track n.id) {
          <article class="item" [class.unread]="!n.read_at" [class.failed]="n.type === 'collection_failed'">
            <p class="when">{{ n.created_at | relativeTime }}</p>
            <div class="body">
              <h3>
                @if (n.job_id) { <a [routerLink]="['/jobs', n.job_id]" (click)="read(n)">{{ n.title }}</a> } @else { {{ n.title }} }
              </h3>
              <p class="muted">{{ n.message }}</p>
            </div>
            @if (!n.read_at) {
              <button mat-button type="button" (click)="read(n)">{{ 'notif.markRead' | t }}</button>
            }
          </article>
        } @empty {
          @if (!loading()) {
            <app-empty-state [title]="'notif.emptyTitle' | t" [message]="'notif.emptyMsg' | t" />
          }
        }
      </section>
      @if (unread() > 0) { <p class="subtle footer">{{ unreadText() }}</p> }
    </div>
  `,
  styles: `
    .list { border-top: 2px solid var(--mtj-ink); }
    .item { display: grid; grid-template-columns: 148px minmax(0, 1fr) auto; gap: 4px 20px; align-items: start; padding: 16px 0; border-bottom: 1px solid var(--mtj-line); }
    .when { color: var(--mtj-ink-3); }
    /* Read items step back; unread ones keep full ink and a bar in the margin. */
    .item h3 { font-size: 1.1875rem; font-weight: 500; color: var(--mtj-ink-2); }
    .item .body p { max-width: 72ch; }
    .item.unread { border-left: 5px solid var(--mtj-ink); padding-left: 13px; grid-template-columns: 130px minmax(0, 1fr) auto; }
    .item.unread h3 { font-weight: 750; color: var(--mtj-ink); }
    .item.failed h3 { color: var(--mtj-danger); }
    .item.failed.unread { border-left-color: var(--mtj-danger); }
    h3 a { text-decoration: none; }
    h3 a:hover { text-decoration: underline; }
    .footer { margin-top: 12px; }
    @media (max-width: 720px) {
      .item, .item.unread { grid-template-columns: minmax(0, 1fr); }
      .item button { justify-self: start; margin-left: -12px; }
    }
  `,
})
export class NotificationsPage {
  protected readonly service = inject(NotificationsService);
  protected readonly loading = signal(true);
  protected readonly unread = computed(() => this.service.unreadCount());
  protected readonly unreadText = computed(() => tn('notif.unread', this.unread()));

  constructor() {
    this.service.refresh().subscribe({ next: () => this.loading.set(false), error: () => this.loading.set(false) });
  }

  protected read(n: AppNotification): void {
    if (!n.read_at) this.service.markRead(n.id).subscribe();
  }

  protected markAll(): void {
    this.service.markAllRead().subscribe();
  }
}
