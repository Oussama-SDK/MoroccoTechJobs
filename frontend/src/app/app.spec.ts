import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { canMoveTo } from './features/applications/application-rules';
import { setLang, t, tn } from './core/i18n/i18n';
import { formatSalary, workModeLabel } from './shared/labels';
import { RelativeTimePipe } from './shared/pipes/relative-time.pipe';
import { checkPublicUrl, fillSearchTemplate } from './shared/url-safety';

describe('App', () => {
  it('creates the root component', async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});

describe('formatSalary', () => {
  it('formats a range in MAD by default', () => {
    expect(formatSalary(8000, 11200, null)).toMatch(/8.000–11.200 MAD/);
  });
  it('returns null when no salary is published', () => {
    expect(formatSalary(null, null, null)).toBeNull();
  });
});

describe('RelativeTimePipe', () => {
  const pipe = new RelativeTimePipe();
  it('describes past dates', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86400_000).toISOString();
    expect(pipe.transform(threeDaysAgo)).toBe('3 days ago');
  });
  it('shows a dash for missing dates', () => {
    expect(pipe.transform(null)).toBe('—');
  });
});

describe('checkPublicUrl (user-added source URLs)', () => {
  it('accepts public http(s) sites', () => {
    expect(checkPublicUrl('https://careers.example.ma/jobs')).toBeNull();
    expect(checkPublicUrl('http://www.emploi.ma')).toBeNull();
  });
  it('rejects addresses that would make the server probe its own network', () => {
    expect(checkPublicUrl('http://localhost:8000')).toBe('local');
    expect(checkPublicUrl('http://127.0.0.1/admin')).toBe('private_ip');
    expect(checkPublicUrl('http://169.254.169.254/latest/meta-data')).toBe('private_ip');
    expect(checkPublicUrl('http://192.168.1.10')).toBe('private_ip');
    expect(checkPublicUrl('http://[::1]/')).toBe('private_ip');
    expect(checkPublicUrl('http://intranet/')).toBe('local');
  });
  it('rejects other schemes, embedded credentials and junk', () => {
    expect(checkPublicUrl('file:///etc/passwd')).toBe('scheme');
    expect(checkPublicUrl('ftp://example.ma')).toBe('scheme');
    expect(checkPublicUrl('https://user:pass@example.ma')).toBe('credentials');
    expect(checkPublicUrl('not a url')).toBe('invalid');
  });
  it('fills search templates with URL-encoded values', () => {
    expect(fillSearchTemplate('https://x.ma/s?q={keyword}&l={city}', 'Full stack', 'Fès')).toBe(
      'https://x.ma/s?q=Full%20stack&l=F%C3%A8s',
    );
  });
});

describe('i18n', () => {
  afterEach(() => setLang('en'));

  it('translates keys and fills placeholders', () => {
    expect(t('apps.updated', { when: 'yesterday' })).toBe('Updated yesterday');
    setLang('fr');
    expect(t('nav.dashboard')).toBe('Tableau de bord');
  });
  it('leaves placeholders without a param untouched (shown literally to the user)', () => {
    expect(t('srcDialog.searchHint')).toContain('{keyword}');
  });
  it('uses each language’s plural rules: French treats 0 as singular', () => {
    expect(tn('market.jobs', 0)).toBe('0 jobs');
    setLang('fr');
    expect(tn('market.jobs', 0)).toBe('0 offre');
    expect(tn('market.jobs', 2)).toBe('2 offres');
  });
  it('follows the language in label helpers and relative times', () => {
    setLang('fr');
    expect(workModeLabel('remote')).toBe('Télétravail');
    expect(new RelativeTimePipe().transform(new Date(Date.now() - 3 * 86400_000).toISOString())).toBe('il y a 3 jours');
  });
  it('keeps <html lang> in sync for screen readers', () => {
    setLang('fr');
    expect(document.documentElement.lang).toBe('fr');
  });
});

describe('canMoveTo', () => {
  it('never treats dropping into the same column as a move', () => {
    expect(canMoveTo('APPLIED', 'APPLIED')).toBe(false);
  });
});
