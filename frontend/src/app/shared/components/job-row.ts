import { Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Job } from '../models';
import { t } from '../../core/i18n/i18n';
import { contractLabel, experienceLabel, formatSalary, sourceColor, workModeLabel } from '../labels';
import { RelativeTimePipe } from '../pipes/relative-time.pipe';
import { TPipe } from '../pipes/t.pipe';
import { MatchStar } from './match-star';

/**
 * One job as a dense, scannable row (not a card): source stripe, title + company,
 * facts, skills, then match score and save toggle on the right.
 */
@Component({
  selector: 'app-job-row',
  imports: [RouterLink, MatIcon, MatIconButton, MatTooltip, MatchStar, RelativeTimePipe, TPipe],
  template: `
    @let j = job();
    <article class="row" [style.--stripe]="stripe()">
      <div class="main">
        <a class="title" [routerLink]="['/jobs', j.id]">{{ j.title }}</a>
        <div class="meta">
          <span class="company">{{ j.company?.name ?? ('common.companyNotListed' | t) }}</span>
          <span>{{ j.city ?? j.location ?? ('common.morocco' | t) }}</span>
          <span class="subtle">{{ j.published_at | relativeTime }}</span>
        </div>
        <div class="facts">
          @if (j.contract_type) { <span class="tag">{{ contract() }}</span> }
          @if (j.experience_level) { <span class="tag">{{ experience() }}</span> }
          <span class="tag" [class.tag-positive]="j.work_mode === 'remote'">{{ workMode() }}</span>
          @if (salary(); as s) { <span class="tag num">{{ s }}</span> }
          @if (!compact()) {
            @for (skill of j.skills.slice(0, 5); track skill) { <span class="skill">{{ skill }}</span> }
          }
        </div>
      </div>
      <div class="side">
        <span class="sources subtle" [matTooltip]="sourceNames()">
          {{ j.sources.length > 1 ? ('job.sourceCount' | t: { count: j.sources.length }) : j.sources[0]?.source_name }}
        </span>
        <app-match-star [score]="j.match_score" [size]="compact() ? 34 : 40" />
        <button
          mat-icon-button
          type="button"
          (click)="toggleSave.emit(j)"
          [attr.aria-label]="(j.is_saved ? 'common.removeSavedLabel' : 'common.saveJob') | t"
          [matTooltip]="(j.is_saved ? 'common.removeSaved' : 'common.save') | t"
        >
          <mat-icon [class.saved]="j.is_saved">{{ j.is_saved ? 'bookmark' : 'bookmark_add' }}</mat-icon>
        </button>
      </div>
    </article>
  `,
  styles: `
    .row {
      display: flex;
      gap: 16px;
      align-items: center;
      padding: 14px 12px 14px 18px;
      border-bottom: 1px solid var(--mtj-line);
      position: relative;
      background: var(--mtj-surface);
    }
    .row::before {
      content: '';
      position: absolute;
      left: 0; top: 12px; bottom: 12px;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: var(--stripe);
    }
    .main { flex: 1; min-width: 0; }
    .title {
      font-weight: 650;
      font-size: 1rem;
      color: var(--mtj-ink);
      text-decoration: none;
    }
    .title:hover { color: var(--mtj-majorelle); text-decoration: underline; text-underline-offset: 3px; }
    .meta { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 2px; color: var(--mtj-ink-2); font-size: 0.9rem; }
    .company { font-weight: 550; color: var(--mtj-ink); }
    .facts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .side { display: flex; align-items: center; gap: 10px; flex: none; }
    .sources { min-width: 84px; text-align: right; }
    mat-icon.saved { color: var(--mtj-majorelle); font-variation-settings: 'FILL' 1; }
    @media (max-width: 640px) {
      .row { align-items: flex-start; }
      .sources { display: none; }
      .side { flex-direction: column; gap: 4px; }
    }
  `,
})
export class JobRow {
  readonly job = input.required<Job>();
  readonly compact = input(false);
  readonly toggleSave = output<Job>();

  protected readonly stripe = computed(() => sourceColor(this.job().sources[0]?.source_name));
  protected readonly contract = computed(() => (this.job().contract_type ? contractLabel(this.job().contract_type!) : ''));
  protected readonly experience = computed(() =>
    this.job().experience_level ? experienceLabel(this.job().experience_level!) : '',
  );
  protected readonly workMode = computed(() => workModeLabel(this.job().work_mode));
  protected readonly salary = computed(() => formatSalary(this.job().salary_min, this.job().salary_max, this.job().salary_currency));
  protected readonly sourceNames = computed(() =>
    t('job.foundOn', { list: this.job().sources.map((s) => s.source_name).join(', ') }),
  );
}
