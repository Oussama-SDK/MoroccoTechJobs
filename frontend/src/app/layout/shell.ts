import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTooltip } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/services/auth.service';
import { NotificationsService } from '../core/services/notifications.service';
import { ThemeService } from '../core/services/theme.service';
import { LANG_NAMES, lang, setLang } from '../core/i18n/i18n';
import { TKey } from '../core/i18n/en';
import { RelativeTimePipe } from '../shared/pipes/relative-time.pipe';
import { TPipe } from '../shared/pipes/t.pipe';

interface NavItem { path: string; label: TKey }

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive, FormsModule, MatIcon, MatIconButton, MatButton,
    MatMenu, MatMenuItem, MatMenuTrigger, MatDivider, MatTooltip, RelativeTimePipe, TPipe,
  ],
  template: `
    <button type="button" class="skip" (click)="main.focus()">{{ 'shell.skip' | t }}</button>

    <header class="top" (keydown.escape)="menuOpen.set(false)">
      <div class="bar"><div class="inner">
        <a class="brand" routerLink="/dashboard" (click)="menuOpen.set(false)">MoroccoTechJobs</a>

        <!-- The search page has its own, larger keyword field. -->
        @if (!onSearchPage()) {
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
        }

        <div class="tools">
          @if (demo) {
            <span class="demo" tabindex="0" [matTooltip]="'shell.demoTip' | t">{{ 'shell.demo' | t }}</span>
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
          >{{ otherLang().short }}</button>

          <button
            mat-icon-button
            type="button"
            class="theme"
            (click)="theme.toggle()"
            [attr.aria-label]="(theme.effective() === 'dark' ? 'shell.toLight' : 'shell.toDark') | t"
            [matTooltip]="(theme.effective() === 'dark' ? 'shell.lightMode' : 'shell.darkMode') | t"
          >
            <mat-icon>{{ theme.effective() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
          </button>

          <button
            mat-button
            type="button"
            class="bell"
            [matMenuTriggerFor]="notifMenu"
            [attr.aria-label]="'shell.notifLabel' | t: { count: notifications.unreadCount() }"
          >
            <mat-icon aria-hidden="true">notifications</mat-icon>
            @if (notifications.unreadCount(); as count) { <span class="num">{{ count }}</span> }
          </button>
          <mat-menu #notifMenu="matMenu" xPosition="before" class="notif-menu">
            @for (n of notifications.items().slice(0, 5); track n.id) {
              <button mat-menu-item type="button" class="notif" (click)="openNotification(n.id, n.job_id)" [class.unread]="!n.read_at">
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
            <button mat-button type="button" [matMenuTriggerFor]="userMenu">{{ auth.user()?.name }}</button>
            <mat-menu #userMenu="matMenu" xPosition="before">
              <p class="menu-email subtle">{{ auth.user()?.email }}</p>
              <a mat-menu-item routerLink="/settings">{{ 'nav.settings' | t }}</a>
              <button mat-menu-item type="button" (click)="logout()">{{ 'shell.signOut' | t }}</button>
            </mat-menu>
          }

          <button
            mat-stroked-button
            type="button"
            class="menu-toggle"
            aria-controls="main-nav"
            [attr.aria-expanded]="menuOpen()"
            (click)="menuOpen.set(!menuOpen())"
          >{{ (menuOpen() ? 'shell.closeMenu' : 'shell.menu') | t }}</button>
        </div>
      </div></div>

      <div class="links" [class.open]="menuOpen()"><nav id="main-nav" class="nav" [attr.aria-label]="'shell.mainNav' | t">
        @for (item of navItems; track item.path) {
          <a
            [class.setup]="item.path === '/sources'"
            [routerLink]="item.path"
            routerLinkActive="active"
            ariaCurrentWhenActive="page"
            (click)="menuOpen.set(false)"
          >{{ item.label | t }}</a>
        }
      </nav></div>
    </header>

    <main #main id="main" tabindex="-1">
      <router-outlet />
    </main>
  `,
  styles: `
    .skip {
      position: fixed; top: 8px; left: 8px; z-index: 20;
      padding: 10px 16px; border: 0; border-radius: var(--mtj-radius);
      background: var(--mtj-ink); color: var(--mtj-ground); font: inherit; font-weight: 650;
    }
    .skip:not(:focus) { transform: translateY(-80px); }
    main:focus { outline: none; }

    /* The brand line stays in reach while scrolling; the page links scroll away under it.
       (contents: the header box must not limit how far the bar can stick.) */
    :host { display: block; }
    .top { display: contents; }
    .bar { position: sticky; top: 0; z-index: 10; background: var(--mtj-ground); border-bottom: 1px solid var(--mtj-line); }
    .links { border-bottom: 2px solid var(--mtj-ink); }
    .inner, .nav { width: 100%; max-width: calc(1320px + 2 * var(--mtj-gutter)); margin: 0 auto; padding: 0 var(--mtj-gutter); box-sizing: border-box; }
    .inner { display: flex; align-items: center; gap: 28px; height: 64px; }
    .brand {
      font: 850 2rem/1 var(--mtj-font-tight);
      color: var(--mtj-ink); text-decoration: none; white-space: nowrap;
    }

    .search {
      flex: 1; max-width: 460px; min-width: 0; height: 40px; box-sizing: border-box;
      display: flex; align-items: center; gap: 8px; padding: 0 10px;
      border: 1px solid var(--mtj-edge); border-radius: var(--mtj-radius);
    }
    .search:hover { border-color: var(--mtj-ink); }
    .search:focus-within { border-color: var(--mtj-focus); outline: 2px solid var(--mtj-focus); }
    .search mat-icon { color: var(--mtj-ink-3); font-size: 20px; width: 20px; height: 20px; }
    .search input { flex: 1; border: 0; outline: 0; background: transparent; font: inherit; color: var(--mtj-ink); min-width: 0; }
    .search input::placeholder { color: var(--mtj-ink-3); opacity: 1; }

    .tools { display: flex; align-items: center; gap: 2px; margin-left: auto; }
    .demo { margin-right: 10px; color: var(--mtj-warning); font-weight: 600; white-space: nowrap; text-decoration: underline dotted 1px; text-underline-offset: 4px; cursor: help; }
    .lang, .bell { min-width: 44px; padding: 0 10px; }
    .bell mat-icon { margin: 0; font-size: 24px; width: 24px; height: 24px; }
    .bell .num { margin-left: 4px; }
    .menu-toggle { display: none; margin-left: 8px; }

    .nav { display: flex; gap: 26px; height: 46px; }
    .nav a {
      display: flex; align-items: center; white-space: nowrap;
      color: var(--mtj-ink-2); font-weight: 600; text-decoration: none;
      box-sizing: border-box; border: solid transparent; border-width: 5px 0;
    }
    .nav a:hover { color: var(--mtj-ink); border-bottom-color: var(--mtj-edge); }
    .nav a.active { color: var(--mtj-ink); border-bottom-color: var(--mtj-ink); }
    .nav .setup { margin-left: auto; }

    .menu-email, .menu-empty { padding: 8px 16px; margin: 0; }
    .notif.notif { padding-top: 10px; padding-bottom: 10px; }
    .notif-title { display: block; white-space: normal; line-height: 1.3; }
    .unread .notif-title { font-weight: 700; }

    @media (max-width: 1180px) {
      .top { display: block; position: sticky; top: 0; z-index: 10; background: var(--mtj-ground); }
      .bar { position: static; border: 0; }
      .menu-toggle { display: inline-flex; }
      .links:not(.open) .nav { display: none; }
      .nav {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0 26px;
        height: auto; padding-bottom: 16px;
      }
      .nav a, .nav a:hover, .nav a.active { min-height: 48px; border: 0; border-top: 1px solid var(--mtj-line); }
      .nav a.active { font-weight: 800; text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 6px; }
      .nav .setup { margin-left: 0; }
    }
    @media (max-width: 560px) { .theme { display: none; } } /* still in Settings */
    @media (max-width: 860px) {
      .top { position: static; }
      .lang, .bell { padding: 0 6px; min-width: 40px; }
      .menu-toggle { margin-left: 4px; padding: 0 14px; }
      .inner { flex-wrap: wrap; height: auto; gap: 0 8px; padding-top: 8px; padding-bottom: 8px; }
      .brand { font-size: 1.625rem; }
      .demo { display: none; }
      .search { order: 3; flex: 1 0 100%; max-width: none; margin-top: 6px; height: 44px; }
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(NotificationsService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  protected readonly demo = environment.demoData;
  /** Single-user mode hides the account menu (Settings is already in the navigation). */
  protected readonly authEnabled = environment.authEnabled;

  protected query = '';

  protected readonly menuOpen = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  protected readonly onSearchPage = computed(() => this.url().split('?')[0] === '/jobs');

  /** Labels are translation keys, resolved in the template so they follow a language switch. */
  protected readonly navItems: NavItem[] = [
    { path: '/dashboard', label: 'nav.dashboard' },
    { path: '/jobs', label: 'nav.jobs' },
    { path: '/saved', label: 'nav.saved' },
    { path: '/ai-matching', label: 'nav.matching' },
    { path: '/applications', label: 'nav.applications' },
    { path: '/notifications', label: 'nav.notifications' },
    { path: '/analytics', label: 'nav.market' },
    { path: '/sources', label: 'nav.sources' },
    { path: '/settings', label: 'nav.settings' },
  ];

  protected readonly otherLangCode = computed(() => (lang() === 'en' ? 'fr' : 'en'));
  protected readonly otherLang = computed(() => LANG_NAMES[this.otherLangCode()]);

  protected toggleLang(): void {
    setLang(this.otherLangCode());
  }

  constructor() {
    // Laravel writes the notification texts, so fetch them again when the language changes.
    effect(() => {
      lang();
      untracked(() => this.notifications.refresh().subscribe({ error: () => undefined })); // the interceptor shows the error
    });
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
