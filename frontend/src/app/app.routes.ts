import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guards';
import { environment } from '../environments/environment';

// Every feature page is lazy loaded (blueprint §11): its code downloads on first visit only.
// Titles are translation keys: I18nTitleStrategy turns them into "<page> · MoroccoTechJobs".
// With environment.authEnabled = false there is no /login page (it falls through to the dashboard).
export const routes: Routes = [
  ...(environment.authEnabled
    ? [
        {
          path: 'login',
          canActivate: [guestGuard],
          title: 'nav.signIn',
          loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
        },
      ]
    : []),
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'nav.dashboard', loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage) },
      { path: 'jobs', title: 'nav.jobs', loadComponent: () => import('./features/jobs/job-search-page').then((m) => m.JobSearchPage) },
      { path: 'jobs/:id', title: 'nav.job', loadComponent: () => import('./features/jobs/job-detail-page').then((m) => m.JobDetailPage) },
      { path: 'saved', title: 'nav.saved', loadComponent: () => import('./features/saved/saved-page').then((m) => m.SavedPage) },
      { path: 'applications', title: 'nav.applications', loadComponent: () => import('./features/applications/applications-page').then((m) => m.ApplicationsPage) },
      { path: 'analytics', title: 'nav.market', loadComponent: () => import('./features/analytics/analytics-page').then((m) => m.AnalyticsPage) },
      { path: 'ai-matching', title: 'nav.matching', loadComponent: () => import('./features/ai-matching/ai-matching-page').then((m) => m.AiMatchingPage) },
      { path: 'sources', title: 'nav.sources', loadComponent: () => import('./features/sources/sources-page').then((m) => m.SourcesPage) },
      { path: 'notifications', title: 'nav.notifications', loadComponent: () => import('./features/notifications/notifications-page').then((m) => m.NotificationsPage) },
      { path: 'settings', title: 'nav.settings', loadComponent: () => import('./features/settings/settings-page').then((m) => m.SettingsPage) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
