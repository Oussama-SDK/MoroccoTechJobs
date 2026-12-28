import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSlider, MatSliderThumb } from '@angular/material/slider';
import { MatSnackBar } from '@angular/material/snack-bar';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { AuthService } from '../../core/services/auth.service';
import { JobsService } from '../../core/services/jobs.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { SearchProfilesService } from '../../core/services/search-profiles.service';
import { SourcesService } from '../../core/services/sources.service';
import { ThemeService } from '../../core/services/theme.service';
import { TKey } from '../../core/i18n/en';
import { LANGS, LANG_NAMES, lang, setLang, t } from '../../core/i18n/i18n';
import { EXPERIENCE_LEVELS, experienceLabel } from '../../shared/labels';
import { ExperienceLevel, FilterOption, NotificationFrequency, SearchProfile, Source } from '../../shared/models';
import { TPipe } from '../../shared/pipes/t.pipe';

const splitList = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

@Component({
  selector: 'app-settings-page',
  imports: [
    ReactiveFormsModule, MatFormField, MatLabel, MatHint, MatInput, MatSelect, MatOption, MatSlideToggle,
    MatSlider, MatSliderThumb, MatButton, MatIconButton, MatIcon, MatButtonToggleGroup, MatButtonToggle, TPipe,
  ],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>{{ 'nav.settings' | t }}</h1>
          @if (auth.user()?.email; as email) {
            <p>{{ 'settings.signedIn' | t: { email } }}</p>
          }
        </div>
      </header>

      <section class="group">
        <div class="about">
          <h2>{{ 'settings.appearance' | t }}</h2>
          <p class="muted">{{ 'settings.appearanceIntro' | t }}</p>
        </div>
        <div class="controls">
        <mat-button-toggle-group
          [value]="theme.mode()"
          (change)="theme.mode.set($event.value)"
          [attr.aria-label]="'settings.appearance' | t"
          hideSingleSelectionIndicator
        >
          <mat-button-toggle value="system">{{ 'settings.matchDevice' | t }}</mat-button-toggle>
          <mat-button-toggle value="light">{{ 'settings.light' | t }}</mat-button-toggle>
          <mat-button-toggle value="dark">{{ 'settings.dark' | t }}</mat-button-toggle>
        </mat-button-toggle-group>
        </div>
      </section>

      <section class="group">
        <div class="about">
          <h2>{{ 'settings.language' | t }}</h2>
          <p class="muted">{{ 'settings.languageIntro' | t }}</p>
        </div>
        <div class="controls">
        <mat-button-toggle-group
          [value]="lang()"
          (change)="setLang($event.value)"
          [attr.aria-label]="'settings.language' | t"
          hideSingleSelectionIndicator
        >
          <!-- Each name is written in its own language (and tagged with lang) so anyone can find theirs. -->
          @for (l of langs; track l) {
            <mat-button-toggle [value]="l" [attr.lang]="l">{{ langNames[l].name }}</mat-button-toggle>
          }
        </mat-button-toggle-group>
        </div>
      </section>

      <section class="group">
        <div class="about">
          <h2>{{ 'settings.email' | t }}</h2>
          <p class="muted">{{ 'settings.emailIntro' | t }}</p>
        </div>
        <div class="controls">
        <form [formGroup]="notifForm" (ngSubmit)="saveNotifications()" class="form">
          <mat-slide-toggle formControlName="email_enabled">{{ 'settings.sendEmails' | t }}</mat-slide-toggle>

          <mat-form-field>
            <mat-label>{{ 'settings.howOften' | t }}</mat-label>
            <mat-select formControlName="frequency">
              @for (f of frequencies; track f.value) { <mat-option [value]="f.value">{{ f.label | t }}</mat-option> }
            </mat-select>
          </mat-form-field>

          <div class="slider">
            <label for="min-score">{{ 'settings.minScore' | t }} <b class="num">{{ notifForm.controls.min_match_score.value }}</b></label>
            <mat-slider min="0" max="100" step="5" discrete>
              <input id="min-score" matSliderThumb formControlName="min_match_score" />
            </mat-slider>
          </div>

          <mat-slide-toggle formControlName="notify_on_collection_failure">{{ 'settings.notifyFailure' | t }}</mat-slide-toggle>

          <div><button mat-flat-button type="submit" [disabled]="notifForm.pristine || savingNotif()">{{ 'settings.saveNotif' | t }}</button></div>
        </form>
        </div>
      </section>

      <section class="group">
        <div class="about">
          <h2>{{ 'settings.searches' | t }}</h2>
          <p class="muted">{{ 'settings.searchesIntro' | t }}</p>
        </div>
        <div class="controls">

        <ul class="profiles">
          @for (p of profiles(); track p.id) {
            <li>
              <div class="profile-info">
                <b>{{ p.name }}</b>
                <p class="subtle">{{ describe(p) }}</p>
              </div>
              <mat-slide-toggle [checked]="p.is_active" (change)="toggleProfile(p, $event.checked)" [attr.aria-label]="'settings.alertsFor' | t: { name: p.name }" />
              <button mat-icon-button type="button" (click)="deleteProfile(p)" [attr.aria-label]="'settings.deleteNamed' | t: { name: p.name }"><mat-icon>delete</mat-icon></button>
            </li>
          } @empty {
            <li class="muted">{{ 'settings.noSearches' | t }}</li>
          }
        </ul>

        <form [formGroup]="profileForm" (ngSubmit)="createProfile()" class="form new-profile">
          <h3>{{ 'settings.addSearch' | t }}</h3>
          <mat-form-field>
            <mat-label>{{ 'common.name' | t }}</mat-label>
            <input matInput formControlName="name" [placeholder]="'settings.namePh' | t" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>{{ 'settings.keywords' | t }}</mat-label>
            <input matInput formControlName="keywords" placeholder="Laravel, PHP" />
            <mat-hint>{{ 'settings.commaHint' | t }}</mat-hint>
          </mat-form-field>
          <div class="two">
            <mat-form-field>
              <mat-label>{{ 'settings.cities' | t }}</mat-label>
              <mat-select formControlName="locations" multiple>
                @for (c of cities(); track c.value) { <mat-option [value]="c.value">{{ c.label }}</mat-option> }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>{{ 'common.experience' | t }}</mat-label>
              <mat-select formControlName="experience_levels" multiple>
                @for (e of experienceLevels; track e) { <mat-option [value]="e">{{ experienceLabel(e) }}</mat-option> }
              </mat-select>
            </mat-form-field>
          </div>
          <mat-form-field>
            <mat-label>{{ 'common.sources' | t }}</mat-label>
            <mat-select formControlName="source_ids" multiple>
              @for (s of sources(); track s.id) { <mat-option [value]="s.id">{{ s.name }}</mat-option> }
            </mat-select>
            <mat-hint>{{ 'settings.sourcesHint' | t }}</mat-hint>
          </mat-form-field>
          <div><button mat-stroked-button type="submit" [disabled]="profileForm.invalid">{{ 'settings.addSearchBtn' | t }}</button></div>
        </form>
        </div>
      </section>
    </div>
  `,
  styles: `
    .group { display: grid; grid-template-columns: 320px minmax(0, 560px); gap: 20px 80px; padding: 32px 0 44px; border-top: 1px solid var(--mtj-line); }
    .page-head + .group { border-top: 2px solid var(--mtj-ink); }
    .about p { margin-top: 8px; }
    .controls { min-width: 0; }
    .form { display: flex; flex-direction: column; gap: 18px; }
    .slider mat-slider { width: calc(100% - 16px); margin: 0; }
    .slider b { margin-left: 6px; font: 800 1.75rem/1 var(--mtj-font-tight); }
    .profiles { list-style: none; margin: 0 0 32px; padding: 0; }
    .profiles li { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--mtj-line); }
    .profiles li:first-child { padding-top: 0; }
    .profile-info { flex: 1; min-width: 0; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    mat-button-toggle-group { max-width: 100%; flex-wrap: wrap; }
    @media (max-width: 960px) { .group { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 560px) { .two { grid-template-columns: 1fr; } }
  `,
})
export class SettingsPage {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly notifications = inject(NotificationsService);
  private readonly profilesApi = inject(SearchProfilesService);
  private readonly sourcesApi = inject(SourcesService);
  private readonly jobsApi = inject(JobsService);
  private readonly snack = inject(MatSnackBar);
  private readonly fb = inject(FormBuilder);

  protected readonly profiles = signal<SearchProfile[]>([]);
  protected readonly sources = signal<Source[]>([]);
  protected readonly cities = signal<FilterOption[]>([]);
  protected readonly savingNotif = signal(false);

  protected readonly lang = lang;
  protected readonly setLang = setLang;
  protected readonly langs = LANGS;
  protected readonly langNames = LANG_NAMES;

  /** Labels are translation keys, resolved in the template. */
  protected readonly frequencies: { value: NotificationFrequency; label: TKey }[] = [
    { value: 'instant', label: 'settings.freq.instant' },
    { value: 'daily', label: 'settings.freq.daily' },
    { value: 'weekly', label: 'settings.freq.weekly' },
    { value: 'never', label: 'settings.freq.never' },
  ];
  protected readonly experienceLevels = EXPERIENCE_LEVELS;
  protected readonly experienceLabel = experienceLabel;

  protected readonly notifForm = this.fb.nonNullable.group({
    email_enabled: true,
    frequency: 'daily' as NotificationFrequency,
    min_match_score: 70,
    notify_on_collection_failure: true,
  });

  protected readonly profileForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    keywords: [''],
    locations: [[] as string[]],
    experience_levels: [[] as ExperienceLevel[]],
    source_ids: [[] as number[]],
  });

  constructor() {
    forkJoin({
      settings: this.notifications.settings(),
      profiles: this.profilesApi.list(),
      sources: this.sourcesApi.list(),
      filters: this.jobsApi.filters(),
    }).subscribe((r) => {
      this.notifForm.reset(r.settings);
      this.profiles.set(r.profiles);
      this.sources.set(r.sources);
      this.cities.set(r.filters.cities);
    });
  }

  protected describe(p: SearchProfile): string {
    const parts = [
      p.keywords.length ? p.keywords.join(', ') : t('settings.anyKeyword'),
      p.locations.length ? p.locations.join(', ') : t('settings.anyCity'),
      p.experience_levels.length ? p.experience_levels.map(experienceLabel).join(', ') : t('settings.anyLevel'),
    ];
    return parts.join('; ');
  }

  protected saveNotifications(): void {
    this.savingNotif.set(true);
    this.notifications.updateSettings(this.notifForm.getRawValue()).subscribe({
      next: (s) => {
        this.savingNotif.set(false);
        this.notifForm.reset(s);
        this.snack.open(t('settings.notifSaved'), undefined, { duration: 2500 });
      },
      error: (err) => {
        this.savingNotif.set(false);
        this.snack.open(apiErrorMessage(err), t('common.dismiss'), { duration: 4000 });
      },
    });
  }

  protected createProfile(): void {
    const v = this.profileForm.getRawValue();
    this.profilesApi
      .create({ name: v.name.trim(), keywords: splitList(v.keywords), locations: v.locations, categories: [], experience_levels: v.experience_levels, source_ids: v.source_ids, is_active: true })
      .subscribe({
        next: (p) => {
          this.profiles.update((l) => [...l, p]);
          this.profileForm.reset();
          this.snack.open(t('settings.searchAdded'), undefined, { duration: 2500 });
        },
        error: (err) => this.snack.open(apiErrorMessage(err), t('common.dismiss'), { duration: 4000 }),
      });
  }

  protected toggleProfile(p: SearchProfile, active: boolean): void {
    this.profiles.update((l) => l.map((x) => (x.id === p.id ? { ...x, is_active: active } : x)));
    this.profilesApi.update(p.id, { is_active: active }).subscribe({
      error: () => this.profiles.update((l) => l.map((x) => (x.id === p.id ? { ...x, is_active: !active } : x))),
    });
  }

  protected deleteProfile(p: SearchProfile): void {
    const before = this.profiles();
    this.profiles.update((l) => l.filter((x) => x.id !== p.id));
    this.profilesApi.delete(p.id).subscribe({
      next: () =>
        this.snack
          .open(t('settings.searchDeleted'), t('common.undo'), { duration: 5000 })
          .onAction()
          .subscribe(() => {
            const { id: _id, ...input } = p;
            this.profilesApi.create(input).subscribe((restored) => this.profiles.update((l) => [...l, restored]));
          }),
      error: () => this.profiles.set(before),
    });
  }
}
