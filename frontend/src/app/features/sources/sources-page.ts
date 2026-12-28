import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { SourcesService } from '../../core/services/sources.service';
import { sourceColor } from '../../shared/labels';
import { CollectionRun, ConnectorType, Source } from '../../shared/models';
import { TKey } from '../../core/i18n/en';
import { t } from '../../core/i18n/i18n';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { TPipe } from '../../shared/pipes/t.pipe';
import { fillSearchTemplate } from '../../shared/url-safety';
import { SourceDialog, SourceDialogData, SourceDialogResult } from './source-dialog';

/** Translation keys for each connector's name and tooltip. */
const CONNECTOR_INFO: Record<ConnectorType, { label: TKey; help: TKey }> = {
  API: { label: 'connector.API.label', help: 'connector.API.help' },
  HTML: { label: 'connector.HTML.label', help: 'connector.HTML.help' },
  RSS: { label: 'connector.RSS.label', help: 'connector.RSS.help' },
  EXTERNAL: { label: 'connector.EXTERNAL.label', help: 'connector.EXTERNAL.help' },
};

@Component({
  selector: 'app-sources-page',
  imports: [MatSlideToggle, MatButton, MatIconButton, MatIcon, MatProgressBar, MatTooltip, RelativeTimePipe, TPipe],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.sources' | t }}</h1>
          <p>
            {{ 'sources.intro' | t }}
            @if (sources().length) {
              <br />{{ 'sources.collecting' | t: { on: collectedCount(), total: collectableCount() } }}
            }
          </p>
        </div>
        <button mat-flat-button type="button" (click)="openDialog()"><mat-icon>add</mat-icon> {{ 'sources.add' | t }}</button>
      </header>

      @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

      <section class="panel sources" [attr.aria-label]="'sources.listLabel' | t">
        @for (s of sources(); track s.id) {
          <div class="source" [class.off]="!s.is_enabled" [style.--stripe]="color(s.name)">
            <mat-slide-toggle
              [checked]="s.is_enabled"
              (change)="toggle(s, $event.checked)"
              [attr.aria-label]="(s.connector_type === 'EXTERNAL' ? 'sources.showShortcutFor' : 'sources.collectFrom') | t: { name: s.name }"
            />
            <div class="info">
              <h3>
                {{ s.name }}
                @if (s.is_custom) { <span class="tag">{{ 'sources.custom' | t }}</span> }
              </h3>
              <p class="subtle">
                <span [matTooltip]="connector[s.connector_type].help | t">{{ connector[s.connector_type].label | t }}</span>
                @if (s.connector_type !== 'EXTERNAL') {
                  · {{ interval(s.collection_interval) }}
                  · @if (s.last_collected_at) { {{ 'sources.lastRun' | t: { when: (s.last_collected_at | relativeTime) } }} }
                    @else { {{ 'sources.notYet' | t }} }
                } @else {
                  · <a [href]="searchExample(s)" target="_blank" rel="noopener noreferrer nofollow">{{ 'sources.trySearch' | t }}</a>
                }
              </p>
            </div>
            <span class="count">
              @if (s.connector_type !== 'EXTERNAL') { <span class="num">{{ s.jobs_count }}</span>&nbsp;<span class="subtle">{{ 'sources.jobs' | t }}</span> }
            </span>
            @if (s.connector_type !== 'EXTERNAL') {
              <button mat-stroked-button type="button" (click)="collect(s)" [disabled]="!s.is_enabled || collectingId() === s.id">
                <mat-icon>sync</mat-icon> {{ (collectingId() === s.id ? 'sources.collectingNow' : 'sources.collectNow') | t }}
              </button>
            } @else {
              <span></span>
            }
            <button mat-icon-button type="button" (click)="openDialog(s)" [attr.aria-label]="'sources.editLabel' | t: { name: s.name }" [matTooltip]="'sources.editTip' | t">
              <mat-icon>edit</mat-icon>
            </button>
          </div>
        }
      </section>

      <section class="panel runs">
        <div class="panel-head">
          <h2>{{ 'sources.history' | t }}</h2>
          <span class="subtle">{{ 'sources.latest' | t }}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{{ 'sources.col.source' | t }}</th>
                <th scope="col">{{ 'sources.col.started' | t }}</th>
                <th scope="col">{{ 'sources.col.result' | t }}</th>
                <th scope="col" class="r">{{ 'sources.col.found' | t }}</th>
                <th scope="col" class="r">{{ 'sources.col.new' | t }}</th>
                <th scope="col" class="r">{{ 'sources.col.duplicates' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (r of runs(); track r.id) {
                <tr>
                  <td>{{ r.source_name }}</td>
                  <td class="subtle">{{ r.started_at | relativeTime }}</td>
                  <td>
                    <span [class]="'status ' + r.status">{{ statusLabel(r) }}</span>
                    @if (r.error_message) { <p class="err">{{ r.error_message }}</p> }
                  </td>
                  <td class="r num">{{ r.jobs_found }}</td>
                  <td class="r num">{{ r.jobs_created }}</td>
                  <td class="r num">{{ r.duplicates_found }}</td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="muted">{{ 'sources.noRuns' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: `
    .sources { padding: 0; overflow: hidden; }
    .source {
      display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto auto; gap: 16px; align-items: center;
      padding: 14px 16px 14px 20px; border-bottom: 1px solid var(--mtj-line);
      border-left: 4px solid var(--stripe);
    }
    .source:last-child { border-bottom: 0; }
    .source.off { border-left-color: var(--mtj-line); }
    .source.off h3 { color: var(--mtj-ink-3); }
    h3 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .count { min-width: 64px; text-align: right; font-weight: 650; }
    .runs { margin-top: 20px; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th { text-align: left; font-weight: 600; color: var(--mtj-ink-2); padding: 8px; border-bottom: 1px solid var(--mtj-line); }
    td { padding: 9px 8px; border-bottom: 1px solid var(--mtj-line); vertical-align: top; }
    .r { text-align: right; }
    .status { font-weight: 600; }
    .status.success { color: var(--mtj-cedar); }
    .status.failed { color: var(--mtj-danger); }
    .status.running, .status.partial { color: var(--mtj-saffron-ink); }
    .err { font-size: 0.8125rem; color: var(--mtj-ink-2); max-width: 46ch; margin-top: 2px; }
    @media (max-width: 720px) {
      .source { grid-template-columns: auto minmax(0, 1fr) auto; }
      .count { display: none; }
      .source > button[mat-stroked-button], .source > span:empty { grid-column: 2; justify-self: start; }
    }
  `,
})
export class SourcesPage {
  private readonly api = inject(SourcesService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  protected readonly sources = signal<Source[]>([]);
  protected readonly runs = signal<CollectionRun[]>([]);
  protected readonly loading = signal(true);
  protected readonly collectingId = signal<number | null>(null);
  protected readonly connector = CONNECTOR_INFO;
  protected readonly color = sourceColor;

  /** Search links aren't collected, so they don't count towards "collecting from X of Y". */
  protected readonly collectableCount = computed(() => this.sources().filter((s) => s.connector_type !== 'EXTERNAL').length);
  protected readonly collectedCount = computed(
    () => this.sources().filter((s) => s.connector_type !== 'EXTERNAL' && s.is_enabled).length,
  );

  constructor() {
    forkJoin({ sources: this.api.list(), runs: this.api.runs() }).subscribe({
      next: (r) => {
        this.sources.set(r.sources);
        this.runs.set(r.runs);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected interval(minutes: number): string {
    if (minutes % 1440 === 0) return minutes === 1440 ? t('interval.everyDay') : t('interval.everyDays', { n: minutes / 1440 });
    return minutes === 60 ? t('interval.everyHour') : t('interval.everyHours', { n: Math.round(minutes / 60) });
  }

  protected statusLabel(r: CollectionRun): string {
    return t(`run.${r.status}`);
  }

  protected searchExample(s: Source): string {
    const t = s.configuration.search_url_template;
    return t ? fillSearchTemplate(t, 'Laravel', 'Rabat') : s.base_url;
  }

  protected openDialog(source?: Source): void {
    this.dialog
      .open<SourceDialog, SourceDialogData, SourceDialogResult>(SourceDialog, {
        data: { source },
        width: '600px',
        maxWidth: '94vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        if ('deletedId' in result) {
          const name = this.sources().find((s) => s.id === result.deletedId)?.name;
          this.sources.update((l) => l.filter((s) => s.id !== result.deletedId));
          this.snack.open(t('sources.deleted', { name: name ?? '' }), undefined, { duration: 3000 });
          return;
        }
        const saved = result.saved;
        const exists = this.sources().some((s) => s.id === saved.id);
        this.sources.update((l) => (exists ? l.map((s) => (s.id === saved.id ? saved : s)) : [...l, saved]));
        this.snack.open(t(exists ? 'sources.updated' : 'sources.added', { name: saved.name }), undefined, { duration: 3000 });
      });
  }

  protected toggle(source: Source, enabled: boolean): void {
    const set = (on: boolean) => this.sources.update((l) => l.map((s) => (s.id === source.id ? { ...s, is_enabled: on } : s)));
    set(enabled);
    this.api.update(source.id, { is_enabled: enabled }).subscribe({
      next: () =>
        this.snack.open(
          source.connector_type === 'EXTERNAL'
            ? t(enabled ? 'sources.shortcutShown' : 'sources.shortcutHidden', { name: source.name })
            : t(enabled ? 'sources.collectionOn' : 'sources.collectionOff', { name: source.name }),
          undefined,
          { duration: 2000 },
        ),
      error: (err) => {
        set(!enabled);
        this.snack.open(apiErrorMessage(err), t('common.dismiss'), { duration: 4000 });
      },
    });
  }

  protected collect(source: Source): void {
    this.collectingId.set(source.id);
    this.api.collect(source.id).subscribe({
      next: (run) => {
        this.collectingId.set(null);
        this.runs.update((l) => [run, ...l]);
        this.sources.update((l) => l.map((s) => (s.id === source.id ? { ...s, last_collected_at: run.started_at } : s)));
        this.snack.open(
          t('sources.collectResult', { name: source.name, found: run.jobs_found, created: run.jobs_created }),
          undefined,
          { duration: 4000 },
        );
      },
      error: (err) => {
        this.collectingId.set(null);
        this.snack.open(apiErrorMessage(err, t('sources.collectFailed')), t('common.dismiss'), { duration: 5000 });
      },
    });
  }
}
