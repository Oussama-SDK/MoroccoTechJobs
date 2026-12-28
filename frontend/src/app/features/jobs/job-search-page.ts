import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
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
    FormsModule, MatFormField, MatLabel, MatInput, MatSelect, MatOption, MatButton, MatIcon,
    MatPaginator, MatProgressBar, JobRow, EmptyState, TPipe,
  ],
  providers: [PAGINATOR_I18N],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.jobs' | t }}</h1>
          <p>
            @if (total() !== null) { {{ countText() }} } @else { {{ 'search.loading' | t }} }
          </p>
        </div>
      </header>

      <form class="filters panel" [class.open]="filtersOpen()" (ngSubmit)="apply({ keyword: draftKeyword })" role="search">
        <mat-form-field class="kw">
          <mat-label>{{ 'search.keyword' | t }}</mat-label>
          <mat-icon matPrefix aria-hidden="true">search</mat-icon>
          <input matInput name="keyword" [(ngModel)]="draftKeyword" [placeholder]="'search.keywordPh' | t" />
        </mat-form-field>
        <button
          mat-stroked-button
          type="button"
          class="filters-toggle"
          (click)="filtersOpen.set(!filtersOpen())"
          [attr.aria-expanded]="filtersOpen()"
        >
          <mat-icon>tune</mat-icon>
          {{ (filtersOpen() ? 'search.hideFilters' : 'search.filters') | t }}{{ activeFilterCount() ? ' (' + activeFilterCount() + ')' : '' }}
        </button>

        <mat-form-field>
          <mat-label>{{ 'search.city' | t }}</mat-label>
          <mat-select [value]="value('city')" (selectionChange)="apply({ city: $event.value })">
            <mat-option [value]="''">{{ 'search.anyCity' | t }}</mat-option>
            @for (o of options()?.cities; track o.value) { <mat-option [value]="o.value">{{ o.label }} ({{ o.count }})</mat-option> }
          </mat-select>
        </mat-form-field>

        <mat-form-field>
          <mat-label>{{ 'common.experience' | t }}</mat-label>
          <mat-select [value]="value('experience')" (selectionChange)="apply({ experience: $event.value })">
            <mat-option [value]="''">{{ 'search.anyLevel' | t }}</mat-option>
            @for (o of experienceOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
        </mat-form-field>

        <mat-form-field>
          <mat-label>{{ 'search.contract' | t }}</mat-label>
          <mat-select [value]="value('contract')" (selectionChange)="apply({ contract: $event.value })">
            <mat-option [value]="''">{{ 'search.anyContract' | t }}</mat-option>
            @for (o of contractOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
        </mat-form-field>

        <mat-form-field>
          <mat-label>{{ 'search.workMode' | t }}</mat-label>
          <mat-select [value]="value('work_mode')" (selectionChange)="apply({ work_mode: $event.value })">
            <mat-option [value]="''">{{ 'search.any' | t }}</mat-option>
            @for (o of workModeOptions(); track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
        </mat-form-field>

        <mat-form-field>
          <mat-label>{{ 'search.source' | t }}</mat-label>
          <mat-select [value]="value('source')" (selectionChange)="apply({ source: $event.value })">
            <mat-option [value]="''">{{ 'search.allSources' | t }}</mat-option>
            @for (o of options()?.sources; track o.value) { <mat-option [value]="o.value">{{ o.label }}</mat-option> }
          </mat-select>
        </mat-form-field>

        <mat-form-field>
          <mat-label>{{ 'search.skill' | t }}</mat-label>
          <mat-select [value]="value('skill')" (selectionChange)="apply({ skill: $event.value })">
            <mat-option [value]="''">{{ 'search.anySkill' | t }}</mat-option>
            @for (o of options()?.skills; track o.value) { <mat-option [value]="o.value">{{ o.label }} ({{ o.count }})</mat-option> }
          </mat-select>
        </mat-form-field>
      </form>

      <div class="toolbar">
        <div class="active">
          @for (f of activeFilters(); track f.key) {
            <button type="button" class="chip" (click)="removeFilter(f.key)" [attr.aria-label]="'search.removeFilter' | t: { label: f.label }">
              {{ f.label }} <mat-icon aria-hidden="true">close</mat-icon>
            </button>
          }
          @if (activeFilters().length > 1) {
            <button mat-button type="button" (click)="clear()">{{ 'search.clearAll' | t }}</button>
          }
        </div>
        <mat-form-field class="sort">
          <mat-label>{{ 'search.sortBy' | t }}</mat-label>
          <mat-select [value]="sortKey()" (selectionChange)="setSort($event.value)">
            <mat-option value="published_at:desc">{{ 'search.sort.newest' | t }}</mat-option>
            <mat-option value="match_score:desc">{{ 'search.sort.match' | t }}</mat-option>
            <mat-option value="published_at:asc">{{ 'search.sort.oldest' | t }}</mat-option>
            <mat-option value="title:asc">{{ 'search.sort.title' | t }}</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <section class="results panel" aria-live="polite" [attr.aria-busy]="loading()">
        @if (loading()) { <mat-progress-bar mode="indeterminate" class="bar" /> }
        @for (job of jobs(); track job.id) {
          <app-job-row [job]="job" (toggleSave)="toggleSave($event)" />
        } @empty {
          @if (!loading()) {
            <app-empty-state [title]="'search.emptyTitle' | t" [message]="'search.emptyMsg' | t">
              <button mat-stroked-button type="button" (click)="clear()">{{ 'search.clearFilters' | t }}</button>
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
    .filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; padding: 16px; }
    .kw { grid-column: span 2; }
    .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 16px 0 12px; flex-wrap: wrap; }
    .active { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chip {
      display: inline-flex; align-items: center; gap: 4px;
      border: 1px solid var(--mtj-majorelle); background: var(--mtj-majorelle-soft); color: var(--mtj-ink);
      border-radius: 999px; padding: 3px 6px 3px 12px; font: inherit; font-size: 0.875rem; cursor: pointer;
    }
    .chip mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .sort { width: 200px; }
    .results { padding: 0; overflow: hidden; position: relative; min-height: 120px; }
    .bar { position: absolute; top: 0; left: 0; right: 0; }
    @media (max-width: 900px) { .filters { grid-template-columns: 1fr 1fr; } }
    .filters-toggle { display: none; }
    @media (max-width: 560px) {
      .filters { grid-template-columns: 1fr; }
      .kw { grid-column: auto; }
      .sort { width: 100%; }
      /* Phones: keyword + toggle only; the other filters open on demand. */
      .filters-toggle { display: inline-flex; justify-self: start; }
      .filters:not(.open) mat-form-field:not(.kw) { display: none; }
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
