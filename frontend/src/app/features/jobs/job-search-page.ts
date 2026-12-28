import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { JobsService } from '../../core/services/jobs.service';
import { EmptyState } from '../../shared/components/empty-state';
import { JobRow } from '../../shared/components/job-row';
import { t, tn } from '../../core/i18n/i18n';
import { PAGINATOR_I18N } from '../../core/i18n/paginator-intl';
import { enumLabel } from '../../shared/labels';
import { FilterOption, Job, JobFilterOptions, JobSearchParams, JobSort } from '../../shared/models';
import { TPipe } from '../../shared/pipes/t.pipe';

const FILTER_KEYS = ['keyword', 'city', 'experience', 'contract', 'work_mode', 'source', 'skill'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

/**
 * Job search. The URL query string is the single source of truth for filters, sort and page:
 * the form writes to the URL, and the URL drives the request.
 */
@Component({
  selector: 'app-job-search-page',
  imports: [
    FormsModule, MatSelect, MatOption, MatButton, MatIcon,
    MatPaginator, MatProgressBar, JobRow, EmptyState, TPipe,
  ],
  providers: [PAGINATOR_I18N],
  template: `
    <div class="page">
      <h1 class="sr-only">{{ 'nav.jobs' | t }}</h1>

      <form (ngSubmit)="apply({ keyword: draftKeyword.trim() })" role="search">
        <!-- The keyword field is the page's headline: what you typed is what you're reading about. -->
        <div class="keyword">
          <input
            name="keyword"
            type="search"
            autocomplete="off"
            enterkeyhint="search"
            [(ngModel)]="draftKeyword"
            [placeholder]="'search.keywordPh' | t"
            [attr.aria-label]="'search.keyword' | t"
          />
          <button mat-flat-button type="submit">{{ 'nav.jobs' | t }}</button>
        </div>

        <button
          mat-stroked-button
          type="button"
          class="filters-toggle"
          aria-controls="filters"
          (click)="filtersOpen.set(!filtersOpen())"
          [attr.aria-expanded]="filtersOpen()"
        >
          {{ (filtersOpen() ? 'search.hideFilters' : 'search.filters') | t }}{{ activeFilterCount() ? ' (' + activeFilterCount() + ')' : '' }}
        </button>

        <div class="filters" id="filters" [class.open]="filtersOpen()">
          <div class="cell" [class.set]="value('city')">
            <span id="f-city">{{ 'search.city' | t }}</span>
            <mat-select aria-labelledby="f-city" panelWidth="auto" [value]="value('city')" (selectionChange)="apply({ city: $event.value })">
              <mat-option [value]="''">{{ 'search.anyCity' | t }}</mat-option>
              @for (o of options()?.cities; track o.value) { <mat-option [value]="o.value">{{ o.label }} ({{ o.count }})</mat-option> }
            </mat-select>
          </div>
          <div class="cell" [class.set]="value('experience')">
            <span id="f-experience">{{ 'common.experience' | t }}</span>
            <mat-select aria-labelledby="f-experience" panelWidth="auto" [value]="value('experience')" (selectionChange)="apply({ experience: $event.value })">
              <mat-option [value]="''">{{ 'search.anyLevel' | t }}</mat-option>
              @for (o of experienceOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
            </mat-select>
          </div>
          <div class="cell" [class.set]="value('contract')">
            <span id="f-contract">{{ 'search.contract' | t }}</span>
            <mat-select aria-labelledby="f-contract" panelWidth="auto" [value]="value('contract')" (selectionChange)="apply({ contract: $event.value })">
              <mat-option [value]="''">{{ 'search.anyContract' | t }}</mat-option>
              @for (o of contractOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
            </mat-select>
          </div>
          <div class="cell" [class.set]="value('work_mode')">
            <span id="f-work_mode">{{ 'search.workMode' | t }}</span>
            <mat-select aria-labelledby="f-work_mode" panelWidth="auto" [value]="value('work_mode')" (selectionChange)="apply({ work_mode: $event.value })">
              <mat-option [value]="''">{{ 'search.any' | t }}</mat-option>
              @for (o of workModeOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
            </mat-select>
          </div>
          <div class="cell" [class.set]="value('source')">
            <span id="f-source">{{ 'search.source' | t }}</span>
            <mat-select aria-labelledby="f-source" panelWidth="auto" [value]="value('source')" (selectionChange)="apply({ source: $event.value })">
              <mat-option [value]="''">{{ 'search.allSources' | t }}</mat-option>
              @for (o of options()?.sources; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
            </mat-select>
          </div>
          <div class="cell" [class.set]="value('skill')">
            <span id="f-skill">{{ 'search.skill' | t }}</span>
            <mat-select aria-labelledby="f-skill" panelWidth="auto" [value]="value('skill')" (selectionChange)="apply({ skill: $event.value })">
              <mat-option [value]="''">{{ 'search.anySkill' | t }}</mat-option>
              @for (o of options()?.skills; track o.value) { <mat-option [value]="o.value">{{ o.label }} ({{ o.count }})</mat-option> }
            </mat-select>
          </div>
        </div>
      </form>

      <div class="toolbar">
        <p class="count" aria-live="polite">
          @if (total() !== null) { {{ countText() }} } @else { {{ 'search.loading' | t }} }
        </p>
        <div class="active">
          @for (f of activeFilters(); track f.key) {
            <button type="button" class="applied" (click)="removeFilter(f.key)" [attr.aria-label]="'search.removeFilter' | t: { label: f.label }">
              {{ f.label }}<mat-icon aria-hidden="true">close</mat-icon>
            </button>
          }
          @if (activeFilters().length > 1) {
            <button mat-button type="button" (click)="clear()">{{ 'search.clearAll' | t }}</button>
          }
        </div>
        <div class="sort">
          <span id="sort-label">{{ 'search.sortBy' | t }}</span>
          <mat-select aria-labelledby="sort-label" panelWidth="auto" [value]="sortKey()" (selectionChange)="setSort($event.value)">
            <mat-option value="published_at:desc">{{ 'search.sort.newest' | t }}</mat-option>
            <mat-option value="match_score:desc">{{ 'search.sort.match' | t }}</mat-option>
            <mat-option value="published_at:asc">{{ 'search.sort.oldest' | t }}</mat-option>
            <mat-option value="title:asc">{{ 'search.sort.title' | t }}</mat-option>
          </mat-select>
        </div>
      </div>

      <section class="results" [class.busy]="loading()" [attr.aria-busy]="loading()">
        @if (loading()) { <mat-progress-bar mode="indeterminate" class="progress" /> }
        @for (job of jobs(); track job.id) {
          <app-job-row [job]="job" (toggleSave)="toggleSave($event)" />
        } @empty {
          @if (!loading()) {
            <app-empty-state [title]="'search.emptyTitle' | t" [message]="'search.emptyMsg' | t">
              <button mat-flat-button type="button" (click)="clear()">{{ 'search.clearFilters' | t }}</button>
            </app-empty-state>
          }
        }
        @if (total(); as t) {
          <mat-paginator
            [length]="t"
            [pageIndex]="page() - 1"
            [pageSize]="perPage()"
            [pageSizeOptions]="[15, 30, 50]"
            (page)="onPage($event)"
            [attr.aria-label]="'search.pageLabel' | t"
          />
        }
      </section>
    </div>
  `,
  styles: `
    .keyword { display: flex; align-items: center; gap: 20px; }
    .keyword input {
      flex: 1; min-width: 0; padding: 0; border: 0; outline: 0; background: none; appearance: none;
      color: var(--mtj-ink); caret-color: var(--mtj-focus);
      font: 800 clamp(2.5rem, 1.7rem + 3.2vw, 4.25rem)/1.15 var(--mtj-font-tight);
    }
    .keyword input::placeholder { color: var(--mtj-ink-3); font-weight: 600; opacity: 1; }
    .keyword button { height: 48px; }

    /* One bar of six fields sharing their borders. The heavy top edge is the keyword's underline. */
    .filters { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); margin-top: 12px; border: 1px solid var(--mtj-edge); border-top: 3px solid var(--mtj-ink); }
    .keyword:focus-within ~ .filters { border-top-color: var(--mtj-focus); }
    .cell { position: relative; border-left: 1px solid var(--mtj-line); }
    .cell:first-child { border-left: 0; }
    .cell > span { position: absolute; top: 9px; left: 14px; color: var(--mtj-ink-3); font-size: 0.9375rem; line-height: 1.2; pointer-events: none; }
    .cell mat-select { box-sizing: border-box; height: 64px; padding: 29px 12px 0 14px; font-weight: 600; }
    .cell mat-select:hover { background: var(--mtj-field); }
    .cell.set { background: var(--mtj-ink); }
    .cell.set mat-select { --mat-select-enabled-trigger-text-color: var(--mtj-ground); --mat-select-enabled-arrow-color: var(--mtj-ground); --mat-select-focused-arrow-color: var(--mtj-ground); }
    .cell.set mat-select:hover { background: var(--mtj-ink-2); }
    .cell.set > span { color: var(--mtj-ground); z-index: 1; }
    mat-select:focus-visible { outline: 3px solid var(--mtj-focus); outline-offset: -3px; }

    .toolbar { display: flex; align-items: center; gap: 12px 24px; flex-wrap: wrap; min-height: 48px; padding: 24px 0 10px; border-bottom: 2px solid var(--mtj-ink); }
    .count { font: 750 1.875rem/1.05 var(--mtj-font-tight); }
    .active { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; flex: 1; }
    .applied {
      display: inline-flex; align-items: center; gap: 6px; min-height: 32px;
      border: 1px solid var(--mtj-edge); border-radius: var(--mtj-radius); background: none; color: var(--mtj-ink);
      padding: 0 6px 0 10px; font: inherit; font-size: 1rem; cursor: pointer;
    }
    .applied:hover { border-color: var(--mtj-ink); background: var(--mtj-field); }
    .applied:active { background: var(--mtj-line); }
    .applied mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .sort { display: flex; align-items: baseline; gap: 8px; }
    .sort > span { color: var(--mtj-ink-3); white-space: nowrap; }
    .sort mat-select { width: 168px; font-weight: 600; }

    .results { position: relative; min-height: 120px; }
    .progress { position: absolute; top: -3px; }
    .results app-job-row { transition: opacity 120ms ease-out; }
    .results.busy app-job-row { opacity: 0.45; }
    mat-paginator { margin-top: 12px; }

    .filters-toggle { display: none; }
    @media (max-width: 1080px) {
      .filters { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .cell:nth-child(4) { border-left: 0; }
      .cell:nth-child(n + 4) { border-top: 1px solid var(--mtj-line); }
    }
    @media (max-width: 720px) {
      .keyword { border-bottom: 3px solid var(--mtj-ink); padding-bottom: 6px; gap: 12px; }
      .keyword:focus-within { border-color: var(--mtj-focus); }
      /* Phones: keyword and toggle only; the keyboard's search key submits. */
      .keyword button { display: none; }
      .filters-toggle { display: inline-flex; margin-top: 14px; }
      .filters { display: none; }
      .filters.open { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--mtj-edge); }
      .cell { border-top: 1px solid var(--mtj-line); }
      .cell:nth-child(odd) { border-left: 0; }
      .cell:nth-child(even) { border-left: 1px solid var(--mtj-line); }
      .cell:nth-child(-n + 2) { border-top: 0; }
      .active { flex: 1 0 100%; order: 3; }
      .active:empty { display: none; }
    }
  `,
})
export class JobSearchPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(JobsService);
  private readonly snack = inject(MatSnackBar);

  protected readonly params = signal<Params>({});
  protected readonly jobs = signal<Job[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly options = signal<JobFilterOptions | null>(null);
  protected draftKeyword = '';
  protected readonly filtersOpen = signal(false);

  protected readonly page = computed(() => Number(this.params()['page'] ?? 1));
  protected readonly perPage = computed(() => Number(this.params()['per_page'] ?? 15));
  protected readonly sortKey = computed(
    () => `${this.params()['sort'] ?? 'published_at'}:${this.params()['direction'] ?? 'desc'}`,
  );

  protected readonly countText = computed(() => tn('search.count', this.total() ?? 0));

  /**
   * Enum filters are labelled here by value rather than with the API's label, so they follow a
   * language switch without refetching. Cities, sources and skills are names: shown as they are.
   */
  private readonly relabel = (rows: FilterOption[] | undefined, kind: 'experience' | 'contract' | 'workMode') =>
    (rows ?? []).map((o) => ({ ...o, label: enumLabel(kind, o.value) }));
  protected readonly experienceOptions = computed(() => this.relabel(this.options()?.experience_levels, 'experience'));
  protected readonly contractOptions = computed(() => this.relabel(this.options()?.contract_types, 'contract'));
  protected readonly workModeOptions = computed(() => this.relabel(this.options()?.work_modes, 'workMode'));

  /** Chips for the filters currently applied, with readable labels. */
  protected readonly activeFilters = computed(() => {
    const p = this.params();
    const o = this.options();
    const labelFor = (key: FilterKey, value: string): string => {
      const lists: Partial<Record<FilterKey, { value: string; label: string }[] | undefined>> = {
        city: o?.cities, experience: this.experienceOptions(), contract: this.contractOptions(),
        work_mode: this.workModeOptions(), source: o?.sources, skill: o?.skills,
      };
      return lists[key]?.find((x) => x.value === value)?.label ?? (key === 'keyword' ? `“${value}”` : value);
    };
    return FILTER_KEYS.filter((k) => p[k]).map((k) => ({ key: k, label: labelFor(k, String(p[k])) }));
  });

  /** Filters other than the keyword, for the mobile "Filters (n)" button. */
  protected readonly activeFilterCount = computed(() => this.activeFilters().filter((f) => f.key !== 'keyword').length);

  constructor() {
    this.api.filters().subscribe((o) => this.options.set(o));

    this.route.queryParams
      .pipe(
        tap((p) => {
          this.params.set(p);
          this.draftKeyword = p['keyword'] ?? '';
          this.loading.set(true);
        }),
        switchMap((p) => this.api.search(this.toCriteria(p))),
        takeUntilDestroyed(),
      )
      .subscribe({
        next: (res) => {
          this.jobs.set(res.data);
          this.total.set(res.meta.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  protected value(key: FilterKey): string {
    return String(this.params()[key] ?? '');
  }

  /** Merge changes into the URL; any filter change resets to page 1. */
  protected apply(changes: Partial<Record<FilterKey, string>>): void {
    const next: Params = { ...this.params(), ...changes, page: null };
    for (const k of Object.keys(next)) if (next[k] === '') next[k] = null;
    this.router.navigate([], { queryParams: next, queryParamsHandling: 'merge' });
  }

  protected removeFilter(key: FilterKey): void {
    this.apply({ [key]: '' });
  }

  protected clear(): void {
    this.router.navigate([], { queryParams: { sort: this.params()['sort'], direction: this.params()['direction'] } });
  }

  protected setSort(value: string): void {
    const [sort, direction] = value.split(':');
    this.router.navigate([], { queryParams: { sort, direction, page: null }, queryParamsHandling: 'merge' });
  }

  protected onPage(e: PageEvent): void {
    this.router.navigate([], {
      queryParams: { page: e.pageIndex + 1, per_page: e.pageSize === 15 ? null : e.pageSize },
      queryParamsHandling: 'merge',
    });
    window.scrollTo({ top: 0 });
  }

  protected toggleSave(job: Job): void {
    const flip = (saved: boolean) => this.jobs.update((l) => l.map((j) => (j.id === job.id ? { ...j, is_saved: saved } : j)));
    flip(!job.is_saved);
    this.api.toggle(job).subscribe({
      next: (saved) => this.snack.open(t(saved ? 'common.jobSaved' : 'common.jobUnsaved'), undefined, { duration: 2000 }),
      error: () => flip(job.is_saved),
    });
  }

  private toCriteria(p: Params): JobSearchParams {
    return {
      keyword: p['keyword'], city: p['city'], experience: p['experience'], contract: p['contract'],
      work_mode: p['work_mode'], source: p['source'], skill: p['skill'],
      sort: (p['sort'] as JobSort) ?? 'published_at', direction: p['direction'] ?? 'desc',
      page: Number(p['page'] ?? 1), per_page: Number(p['per_page'] ?? 15),
    };
  }
}
