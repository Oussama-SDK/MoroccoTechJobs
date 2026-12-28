import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Job } from '../models';
import { t } from '../../core/i18n/i18n';
import { contractLabel, experienceLabel, formatSalary, workModeLabel } from '../labels';
import { RelativeTimePipe } from '../pipes/relative-time.pipe';
import { TPipe } from '../pipes/t.pipe';
import { CityPlate } from './city-plate';
import { MatchScore } from './match-score';

/**
 * One job as a line of a ledger: city plate, title and company, then contract, salary and date in
 * fixed columns so they can be compared down the list. The row adapts to its own width (container
 * query), not the window's, because the dashboard shows it in a narrower column than the search.
 */
@Component({
  selector: 'app-job-row',
  imports: [RouterLink, MatIcon, MatIconButton, MatTooltip, CityPlate, MatchScore, RelativeTimePipe, TPipe],
  template: `
    @let j = job();
    <article class="row">
      <app-city-plate class="city" [city]="j.city ?? j.location" [remote]="j.work_mode === 'remote'" />
      <div class="main">
        <h3><a class="title" [routerLink]="['/jobs', j.id]">{{ j.title }}</a></h3>
        <p class="company">{{ j.company?.name ?? ('common.companyNotListed' | t) }}</p>
        @if (!compact() && j.skills.length) { <p class="skills">{{ j.skills.slice(0, 5).join(', ') }}</p> }
      </div>
      <p class="terms">
        @if (terms()) { <span>{{ terms() }}</span> }
        @if (j.work_mode !== 'unknown') { <span>{{ workMode() }}</span> }
      </p>
      <p class="salary num">{{ salary() }}</p>
      <p class="seen">
        <span>{{ j.published_at | relativeTime }}</span>
        <span class="sources" [matTooltip]="sourceNames()">
          {{ j.sources.length > 1 ? ('job.sourceCount' | t: { count: j.sources.length }) : j.sources[0]?.source_name }}
        </span>
      </p>
      <app-match-score class="score" [score]="j.match_score" />
      <button
        mat-icon-button
        class="save"
        type="button"
        (click)="toggleSave.emit(j)"
        [attr.aria-label]="(j.is_saved ? 'common.removeSavedLabel' : 'common.saveJob') | t"
        [attr.aria-pressed]="j.is_saved"
        [matTooltip]="(j.is_saved ? 'common.removeSaved' : 'common.save') | t"
      >
        <mat-icon [class.saved]="j.is_saved">bookmark</mat-icon>
      </button>
    </article>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .row {
      position: relative;
      display: grid; align-items: start; column-gap: 20px;
      grid-template-columns: 104px minmax(0, 1fr) 168px 164px 128px 44px 40px;
      grid-template-areas: 'city main terms salary seen score save';
      padding: 14px 0;
      border-bottom: 1px solid var(--mtj-line);
    }
    /* The whole line opens the job; hovering fills it slightly past the text edge. */
    .row:hover { background: var(--mtj-field); box-shadow: -10px 0 0 var(--mtj-field), 10px 0 0 var(--mtj-field); }
    .row:active { background: var(--mtj-line); box-shadow: -10px 0 0 var(--mtj-line), 10px 0 0 var(--mtj-line); }
    .title { text-decoration: none; }
    .title::after { content: ''; position: absolute; inset: 0; }
    .title:focus-visible { outline: none; }
    .title:focus-visible::after { outline: 3px solid var(--mtj-focus); outline-offset: -1px; }
    .row:hover .title { text-decoration: underline; text-decoration-thickness: 2px; }

    .city { grid-area: city; }
    .main { grid-area: main; min-width: 0; }
    h3 { font-size: 1.1875rem; line-height: 1.25; }
    .company { color: var(--mtj-ink-2); }
    .skills { color: var(--mtj-ink-3); font-size: 1rem; }
    .terms, .seen { display: flex; flex-direction: column; font-size: 1rem; }
    .terms { grid-area: terms; }
    .salary { grid-area: salary; white-space: nowrap; font-weight: 650; font-size: 1rem; }
    .seen { grid-area: seen; color: var(--mtj-ink-3); align-items: flex-start; }
    .sources { position: relative; z-index: 1; overflow-wrap: anywhere; }
    .score { grid-area: score; }
    .save { grid-area: save; z-index: 1; margin-top: -6px; }
    mat-icon { font-variation-settings: 'FILL' 0; }
    mat-icon.saved { font-variation-settings: 'FILL' 1; }

    @container (max-width: 980px) {
      .row {
        grid-template-columns: 104px minmax(0, 1fr) 156px 104px auto 40px;
        grid-template-areas: 'city main terms seen score save' 'city main salary seen score save';
        grid-template-rows: auto 1fr;
      }
      .sources { display: none; }
    }
    @container (max-width: 600px) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto 40px;
        grid-template-areas: 'city seen save' 'main main score' 'terms terms terms' 'salary salary salary';
        grid-template-rows: none;
        column-gap: 12px;
      }
      .city { justify-self: start; }
      .seen { align-self: center; }
      .main { padding-top: 8px; }
      .score { padding-top: 10px; }
      .terms { flex-direction: row; flex-wrap: wrap; gap: 0 14px; padding-top: 4px; }
      .salary:empty { display: none; }
    }
  `,
})
export class JobRow {
  readonly job = input.required<Job>();
  readonly compact = input(false);
  readonly toggleSave = output<Job>();

  /** "CDI, Junior": the two facts people filter on first. An internship says so once. */
  protected readonly terms = computed(() => {
    const { contract_type, experience_level } = this.job();
    const level = contract_type === 'internship' && experience_level === 'internship' ? null : experience_level;
    return [contract_type && contractLabel(contract_type), level && experienceLabel(level)]
      .filter(Boolean)
      .join(', ');
  });
  protected readonly workMode = computed(() => workModeLabel(this.job().work_mode));
  protected readonly salary = computed(() => formatSalary(this.job().salary_min, this.job().salary_max, this.job().salary_currency));
  protected readonly sourceNames = computed(() =>
    t('job.foundOn', { list: this.job().sources.map((s) => s.source_name).join(', ') }),
  );
}
