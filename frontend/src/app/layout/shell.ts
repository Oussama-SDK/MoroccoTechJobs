import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatBadge } from '@angular/material/badge';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { MatTooltip } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';
import { isMockApi } from '../core/mock/mock-api.interceptor';
import { AuthService } from '../core/services/auth.service';
import { NotificationsService } from '../core/services/notifications.service';
import { ThemeService } from '../core/services/theme.service';
import { LANG_NAMES, lang, setLang } from '../core/i18n/i18n';
import { TKey } from '../core/i18n/en';
import { RelativeTimePipe } from '../shared/pipes/relative-time.pipe';
import { TPipe } from '../shared/pipes/t.pipe';

interface NavItem { path: string; label: TKey; icon: string }

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive, FormsModule,
    MatSidenavContainer, MatSidenav, MatSidenavContent, MatIcon, MatIconButton, MatButton,
    MatMenu, MatMenuItem, MatMenuTrigger, MatBadge, MatDivider, MatTooltip, RelativeTimePipe, TPipe,
  ],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav
        #nav
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile()"
        class="nav"
        [attr.aria-label]="'shell.mainNav' | t"
      >
        <a class="brand" routerLink="/dashboard" (click)="closeIfMobile(nav)">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <g fill="currentColor"><rect x="7" y="7" width="18" height="18" rx="2"/><rect x="7" y="7" width="18" height="18" rx="2" transform="rotate(45 16 16)"/></g>
            <circle cx="16" cy="16" r="4.5" fill="var(--mtj-saffron)"/>
          </svg>
          <span>MoroccoTech<b>Jobs</b></span>
        </a>

        <nav>
          @for (group of navGroups; track group.title) {
            <p class="group">{{ group.title | t }}</p>
            @for (item of group.items; track item.path) {
              <a
                class="link"
                [routerLink]="item.path"
                routerLinkActive="active"
                [routerLinkActiveOptions]="{ exact: item.path === '/jobs' }"
                (click)="closeIfMobile(nav)"
              >
                <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>
                <span>{{ item.label | t }}</span>
              </a>
            }
          }
        </nav>
      </mat-sidenav>

      <mat-sidenav-content>
        <header class="topbar">
          @if (isMobile()) {
            <button mat-icon-button type="button" (click)="nav.toggle()" [attr.aria-label]="'shell.openNav' | t">
              <mat-icon>menu</mat-icon>
            </button>
          }
          <form class="search" role="search" (ngSubmit)="search()">
            <mat-icon aria-hidden="true">search</mat-icon>
            <input
              name="q"
              [(ngModel)]="query"
              [placeholder]="'shell.searchPlaceholder' | t"
              [attr.aria-label]="'shell.searchLabel' | t"
              autocomplete="off"
            />
          </form>

          @if (mock) {
            <span class="demo" [matTooltip]="'shell.demoTip' | t">{{ 'shell.demo' | t }}</span>
          }

          <!-- Shows the language you'd switch TO, labelled in that language so it's findable either way. -->
          <button
            mat-button
            type="button"
            class="lang"
            (click)="toggleLang()"
            [attr.aria-label]="otherLang().switchTo"
            [attr.lang]="otherLangCode()"
            [matTooltip]="otherLang().switchTo"
          >
            <mat-icon>translate</mat-icon>{{ otherLang().short }}
          </button>

          <button
            mat-icon-button
            type="button"
            (click)="theme.toggle()"
            [attr.aria-label]="(theme.effective() === 'dark' ? 'shell.toLight' : 'shell.toDark') | t"
            [matTooltip]="(theme.effective() === 'dark' ? 'shell.lightMode' : 'shell.darkMode') | t"
          >
            <mat-icon>{{ theme.effective() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
          </button>

          <button
            mat-icon-button
            type="button"
            [matMenuTriggerFor]="notifMenu"
            [attr.aria-label]="'shell.notifLabel' | t: { count: notifications.unreadCount() }"
            [matBadge]="notifications.unreadCount()"
            [matBadgeHidden]="notifications.unreadCount() === 0"
            matBadgeSize="small"
            [matBadgeDescription]="'shell.notifBadge' | t"
          >
            <mat-icon aria-hidden="true">notifications</mat-icon>
          </button>
          <mat-menu #notifMenu="matMenu" xPosition="before" class="notif-menu">
            @for (n of notifications.items().slice(0, 5); track n.id) {
              <button mat-menu-item type="button" (click)="openNotification(n.id, n.job_id)" [class.unread]="!n.read_at">
                <span class="notif-title">{{ n.title }}</span>
                <span class="subtle">{{ n.created_at | relativeTime }}</span>
              </button>
            } @empty {
              <p class="menu-empty muted">{{ 'shell.noNotif' | t }}</p>
            }
            <mat-divider />
            <a mat-menu-item routerLink="/notifications">{{ 'shell.allNotif' | t }}</a>
          </mat-menu>

          @if (authEnabled) {
            <button mat-button type="button" [matMenuTriggerFor]="userMenu" class="user">
              <span class="avatar" aria-hidden="true">{{ initials() }}</span>
              @if (!isMobile()) { <span>{{ auth.user()?.name }}</span> }
            </button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <p class="menu-email subtle">{{ auth.user()?.email }}</p>
              <a mat-menu-item routerLink="/settings"><mat-icon>tune</mat-icon>{{ 'nav.settings' | t }}</a>
              <button mat-menu-item type="button" (click)="logout()"><mat-icon>logout</mat-icon>{{ 'shell.signOut' | t }}</button>
            </mat-menu>
          }
        </header>

        <main id="main">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    .container { height: 100vh; background: var(--mtj-canvas); }
    .nav {
      width: 236px;
      border-right: 1px solid var(--mtj-line);
      background: var(--mtj-surface);
      border-radius: 0;
      padding: 16px 12px;
      box-sizing: border-box;
    }
    .brand {
      display: flex; align-items: center; gap: 10px;
      padding: 4px 10px 18px;
      color: var(--mtj-majorelle);
      text-decoration: none;
      font-size: 1.05rem; font-weight: 600; letter-spacing: -0.01em;
    }
    .brand span { color: var(--mtj-ink); }
    .brand b { font-weight: 800; color: var(--mtj-majorelle); }
    .group { margin: 16px 10px 4px; font-size: 0.8rem; color: var(--mtj-ink-3); font-weight: 600; }
    .link {
      display: flex; align-items: center; gap: 12px;
      padding: 8px 10px; margin: 1px 0;
      border-radius: var(--mtj-radius-s);
      color: var(--mtj-ink-2); text-decoration: none; font-weight: 500;
    }
    .link mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .link:hover { background: var(--mtj-canvas); color: var(--mtj-ink); }
    .link.active { background: var(--mtj-majorelle-soft); color: var(--mtj-majorelle); font-weight: 650; }
    .link.active mat-icon { font-variation-settings: 'FILL' 1; }

    .topbar {
      position: sticky; top: 0; z-index: 5;
      display: flex; align-items: center; gap: 8px;
      padding: 10px 24px;
      background: color-mix(in srgb, var(--mtj-canvas) 88%, transparent);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--mtj-line);
    }
    .search {
      flex: 1; max-width: 520px; min-width: 0;
      display: flex; align-items: center; gap: 8px;
      padding: 0 12px; height: 40px;
      background: var(--mtj-surface);
      border: 1px solid var(--mtj-line);
      border-radius: 999px;
      margin-right: auto;
    }
    .search:focus-within { border-color: var(--mtj-majorelle); }
    .search mat-icon { color: var(--mtj-ink-3); font-size: 20px; width: 20px; height: 20px; }
    .search input { flex: 1; border: 0; outline: 0; background: transparent; font: inherit; color: var(--mtj-ink); min-width: 0; }
    .demo {
      font-size: 0.8rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px;
      color: var(--mtj-saffron-ink);
      background: color-mix(in srgb, var(--mtj-saffron) 18%, transparent);
      cursor: help;
    }
    .lang { min-width: 0; padding: 0 10px; font-weight: 650; letter-spacing: 0.02em; }
    .lang mat-icon { margin-right: 4px; }
    .user { gap: 8px; }
    .avatar {
      display: inline-grid; place-items: center;
      width: 30px; height: 30px; border-radius: 50%;
      background: var(--mtj-majorelle); color: var(--mtj-surface);
      font-size: 0.8rem; font-weight: 700;
      margin-right: 6px;
    }
    .menu-email, .menu-empty { padding: 8px 16px; margin: 0; }
    .notif-title { display: block; font-weight: 500; white-space: normal; line-height: 1.3; }
    .unread .notif-title { font-weight: 700; }
    @media (max-width: 720px) { .topbar { padding: 8px 12px; } .demo { display: none; } }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(NotificationsService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  protected readonly mock = isMockApi();
  /** Single-user mode hides the account menu (Settings is already in the sidebar). */
  protected readonly authEnabled = environment.authEnabled;

  protected query = '';

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver).observe('(max-width: 960px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '?')
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase(),
  );

  /** Labels are translation keys, resolved in the template so they follow a language switch. */
  protected readonly navGroups: { title: TKey; items: NavItem[] }[] = [
    {
      title: 'nav.group.find',
      items: [
        { path: '/dashboard', label: 'nav.dashboard', icon: 'space_dashboard' },
        { path: '/jobs', label: 'nav.jobs', icon: 'travel_explore' },
        { path: '/saved', label: 'nav.saved', icon: 'bookmarks' },
        { path: '/ai-matching', label: 'nav.matching', icon: 'auto_awesome' },
      ],
    },
    {
      title: 'nav.group.track',
      items: [
        { path: '/applications', label: 'nav.applications', icon: 'view_kanban' },
        { path: '/notifications', label: 'nav.notifications', icon: 'notifications' },
      ],
    },
    {
      title: 'nav.group.insights',
      items: [
        { path: '/analytics', label: 'nav.market', icon: 'insights' },
        { path: '/sources', label: 'nav.sources', icon: 'hub' },
        { path: '/settings', label: 'nav.settings', icon: 'tune' },
      ],
    },
  ];

  protected readonly otherLangCode = computed(() => (lang() === 'en' ? 'fr' : 'en'));
  protected readonly otherLang = computed(() => LANG_NAMES[this.otherLangCode()]);

  protected toggleLang(): void {
    setLang(this.otherLangCode());
  }

  constructor() {
    this.notifications.refresh().subscribe();
  }

  protected closeIfMobile(nav: MatSidenav): void {
    if (this.isMobile()) nav.close();
  }

  protected search(): void {
    this.router.navigate(['/jobs'], { queryParams: { keyword: this.query.trim() || null } });
  }

  protected openNotification(id: number, jobId: number | null): void {
    this.notifications.markRead(id).subscribe();
    if (jobId) this.router.navigate(['/jobs', jobId]);
  }

  protected logout(): void {
    this.auth.logout().subscribe(() => this.router.navigate(['/login']));
  }
}
