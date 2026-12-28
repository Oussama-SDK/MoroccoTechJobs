import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { NotificationsService } from '../../core/services/notifications.service';
import { EmptyState } from '../../shared/components/empty-state';
import { AppNotification } from '../../shared/models';
import { tn } from '../../core/i18n/i18n';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';

const ICONS: Record<AppNotification['type'], string> = {
  new_match: 'auto_awesome',
  daily_summary: 'summarize',
  collection_failed: 'sync_problem',
  application_reminder: 'event',
};

@Component({
  selector: 'app-notifications-page',
  imports: [RouterLink, MatButton, MatIcon, MatProgressBar, EmptyState, RelativeTimePipe, TPipe],
  template: `
    <div class="page narrow">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.notifications' | t }}</h1>
          <p>{{ 'notif.intro' | t }} <a routerLink="/settings">{{ 'nav.settings' | t }}</a>.</p>
        </div>
        <button mat-stroked-button type="button" (click)="markAll()" [disabled]="service.unreadCount() === 0">{{ 'notif.markAll' | t }}</button>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      <section class="panel list">
        @for (n of service.items(); track n.id) {
          <article class="item" [class.unread]="!n.read_at">
            <mat-icon aria-hidden="true" [class]="n.type">{{ icons[n.type] }}</mat-icon>
            <div class="body">
              <h3>
                @if (n.job_id) { <a [routerLink]="['/jobs', n.job_id]" (click)="read(n)">{{ n.title }}</a> } @else { {{ n.title }} }
              </h3>
              <p class="muted">{{ n.message }}</p>
              <p class="subtle">{{ n.created_at | relativeTime }}</p>
            </div>
            @if (!n.read_at) {
              <button mat-button type="button" (click)="read(n)">{{ 'notif.markRead' | t }}</button>
            }
          </article>
        } @empty {
          @if (!loading()) {
            <app-empty-state icon="notifications_off" [title]="'notif.emptyTitle' | t" [message]="'notif.emptyMsg' | t" />
          }
        }
      </section>
      @if (unread() > 0) { <p class="subtle footer">{{ unreadText() }}</p> }
    </div>
  `,
  styles: `
    .narrow { max-width: 820px; }
    .list { padding: 0; overflow: hidden; }
    .item { display: flex; gap: 14px; align-items: flex-start; padding: 16px 20px; border-bottom: 1px solid var(--mtj-line); }
    .item:last-child { border-bottom: 0; }
    .item.unread { background: color-mix(in srgb, var(--mtj-majorelle-soft) 55%, var(--mtj-surface)); }
    .item.unread h3 { font-weight: 750; }
    .body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    h3 a { color: var(--mtj-ink); }
    mat-icon { margin-top: 2px; color: var(--mtj-majorelle); }
    mat-icon.new_match { color: var(--mtj-saffron-ink); }
    mat-icon.collection_failed { color: var(--mtj-danger); }
    .footer { margin-top: 10px; }
  `,
})
export class NotificationsPage {
  protected readonly service = inject(NotificationsService);
  protected readonly icons = ICONS;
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
