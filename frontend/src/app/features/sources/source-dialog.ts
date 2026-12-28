import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { HttpErrorResponse } from '@angular/common/http';
import { startWith } from 'rxjs';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { SourcesService } from '../../core/services/sources.service';
import { CollectionMethod, Source, SourceInput } from '../../shared/models';
import { TKey } from '../../core/i18n/en';
import { t } from '../../core/i18n/i18n';
import { TPipe } from '../../shared/pipes/t.pipe';
import {
  UrlProblem, fillSearchTemplate, publicUrlValidator, searchTemplateValidator, urlProblemMessage,
} from '../../shared/url-safety';

export interface SourceDialogData { source?: Source }
export type SourceDialogResult = { saved: Source } | { deletedId: number };

/** Labels are translation keys, resolved in the template. */
export const INTERVAL_OPTIONS: { value: number; label: TKey }[] = [
  { value: 60, label: 'interval.opt.60' },
  { value: 120, label: 'interval.opt.120' },
  { value: 240, label: 'interval.opt.240' },
  { value: 360, label: 'interval.opt.360' },
  { value: 720, label: 'interval.opt.720' },
  { value: 1440, label: 'interval.opt.1440' },
];

const METHODS: { value: CollectionMethod; title: TKey; help: TKey }[] = [
  { value: 'jsonld', title: 'method.jsonld.title', help: 'method.jsonld.help' },
  { value: 'rss', title: 'method.rss.title', help: 'method.rss.help' },
  { value: 'search_link', title: 'method.search_link.title', help: 'method.search_link.help' },
];

@Component({
  selector: 'app-source-dialog',
  imports: [
    ReactiveFormsModule, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose,
    MatFormField, MatLabel, MatHint, MatError, MatInput, MatSelect, MatOption, MatRadioGroup, MatRadioButton,
    MatCheckbox, MatSlideToggle, MatButton, MatIcon, MatProgressBar, TPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ isNew ? ('srcDialog.addTitle' | t) : ('srcDialog.editTitle' | t: { name: data.source!.name }) }}</h2>
    @if (busy()) { <mat-progress-bar mode="indeterminate" /> }
    <mat-dialog-content>
      <form [formGroup]="form" class="form" (ngSubmit)="save()" id="source-form">
        @if (builtIn) {
          <p class="builtin-note">
            <mat-icon aria-hidden="true">info</mat-icon>
            <span>{{ 'srcDialog.builtIn' | t: { name: data.source!.name } }}</span>
          </p>
        } @else {
          <mat-form-field>
            <mat-label>{{ 'common.name' | t }}</mat-label>
            <input matInput formControlName="name" [placeholder]="'srcDialog.namePh' | t" maxlength="60" />
            <mat-error>{{ 'srcDialog.nameError' | t }}</mat-error>
          </mat-form-field>
        }

        <mat-form-field>
          <mat-label>{{ 'srcDialog.website' | t }}</mat-label>
          <input matInput formControlName="base_url" placeholder="https://careers.example.ma" inputmode="url" />
          <mat-error>{{ urlError('base_url') }}</mat-error>
        </mat-form-field>

        @if (!builtIn) {
          <fieldset>
            <legend>{{ 'srcDialog.howCollect' | t }}</legend>
            <mat-radio-group formControlName="method" class="methods">
              @for (m of methods; track m.value) {
                <mat-radio-button [value]="m.value">
                  <span class="m-title">{{ m.title | t }}</span>
                  <span class="m-help subtle">{{ m.help | t }}</span>
                </mat-radio-button>
              }
            </mat-radio-group>
          </fieldset>
        }

        @if (method() === 'search_link') {
            <mat-form-field>
              <mat-label>{{ 'srcDialog.searchLink' | t }}</mat-label>
              <input matInput formControlName="search_url_template" placeholder="https://example.ma/jobs?q={keyword}&city={city}" />
              <mat-hint>{{ 'srcDialog.searchHint' | t }}</mat-hint>
              <mat-error>{{ templateError() }}</mat-error>
            </mat-form-field>
            @if (preview(); as p) {
              <p class="preview subtle">{{ 'srcDialog.example' | t }} <a [href]="p" target="_blank" rel="noopener noreferrer nofollow">{{ p }}</a></p>
            }
          } @else {
            <mat-form-field>
              <mat-label>{{ (method() === 'rss' ? 'srcDialog.feed' : 'srcDialog.jobsPage') | t }}{{ builtIn ? ('srcDialog.optional' | t) : '' }}</mat-label>
              <input matInput formControlName="start_url" [placeholder]="method() === 'rss' ? 'https://example.ma/jobs.rss' : 'https://careers.example.ma/jobs'" inputmode="url" />
              @if (builtIn) { <mat-hint>{{ 'srcDialog.startHint' | t }}</mat-hint> }
              <mat-error>{{ urlError('start_url') }}</mat-error>
            </mat-form-field>
          }

        <div class="row">
          @if (method() !== 'search_link') {
            <mat-form-field class="interval">
              <mat-label>{{ 'srcDialog.check' | t }}</mat-label>
              <mat-select formControlName="collection_interval">
                @for (o of intervals; track o.value) { <mat-option [value]="o.value">{{ o.label | t }}</mat-option> }
              </mat-select>
              <mat-hint>{{ 'srcDialog.checkHint' | t }}</mat-hint>
            </mat-form-field>
          }
          <mat-slide-toggle formControlName="is_enabled">{{ (method() === 'search_link' ? 'srcDialog.showShortcut' : 'srcDialog.collectSite') | t }}</mat-slide-toggle>
        </div>

        @if (needsTerms()) {
          <mat-checkbox formControlName="terms" class="terms">
            {{ 'srcDialog.terms' | t }}
          </mat-checkbox>
          @if (form.controls.terms.touched && form.controls.terms.invalid) {
            <p class="error">{{ 'srcDialog.termsError' | t }}</p>
          }
        }

        @if (serverError()) { <p class="error" role="alert">{{ serverError() }}</p> }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions>
      @if (confirmDelete()) {
        <span class="confirm">
          {{ 'srcDialog.confirmDelete' | t: { name: data.source!.name } }}
          @if (builtIn) { <span class="subtle">{{ 'srcDialog.readd' | t }}</span> }
        </span>
        <button mat-button type="button" (click)="confirmDelete.set(false)">{{ 'common.keep' | t }}</button>
        <button mat-flat-button type="button" class="danger" (click)="remove()" [disabled]="busy()">{{ 'srcDialog.deleteSite' | t }}</button>
      } @else {
        @if (data.source) {
          <button mat-button type="button" class="danger-text" (click)="confirmDelete.set(true)"><mat-icon>delete</mat-icon> {{ 'common.delete' | t }}</button>
        }
        <span class="spacer"></span>
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
        <button mat-flat-button type="submit" form="source-form" [disabled]="busy()">{{ (isNew ? 'srcDialog.addSite' : 'common.saveChanges') | t }}</button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: 14px; padding-top: 4px; }
    fieldset { border: 0; padding: 0; margin: 0; }
    legend { font-weight: 600; margin-bottom: 6px; }
    .methods { display: flex; flex-direction: column; gap: 4px; }
    .m-title { display: block; font-weight: 550; }
    .m-help { display: block; line-height: 1.35; }
    .row { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
    .interval { flex: 1; min-width: 200px; }
    .preview { word-break: break-all; margin-top: -4px; }
    .terms { margin-top: 2px; }
    .error { color: var(--mtj-danger); font-size: 0.875rem; }
    .spacer { flex: 1; }
    .confirm { margin-right: auto; font-weight: 600; display: flex; flex-direction: column; }
    .confirm .subtle { font-weight: 400; }
    .builtin-note {
      display: flex; gap: 10px; align-items: flex-start; margin: 0;
      padding: 10px 12px; border-radius: var(--mtj-radius-s);
      background: var(--mtj-majorelle-soft); color: var(--mtj-ink); font-size: 0.9rem;
    }
    .builtin-note mat-icon { flex: none; color: var(--mtj-majorelle); font-size: 20px; width: 20px; height: 20px; }
    .danger-text { color: var(--mtj-danger); }
    .danger { --mat-button-filled-container-color: var(--mtj-danger); }
  `,
})
export class SourceDialog {
  protected readonly data = inject<SourceDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<SourceDialog, SourceDialogResult>>(MatDialogRef);
  private readonly api = inject(SourcesService);

  protected readonly isNew = !this.data.source;
  protected readonly builtIn = !!this.data.source && !this.data.source.is_custom;
  protected readonly methods = METHODS;
  protected readonly intervals = INTERVAL_OPTIONS;
  protected readonly busy = signal(false);
  protected readonly serverError = signal<string | null>(null);
  protected readonly confirmDelete = signal(false);

  /** Built-in sources have no stored method; derive it from the connector type so the right link field shows. */
  private readonly initialMethod: CollectionMethod =
    this.data.source?.configuration.method ??
    (this.data.source?.connector_type === 'EXTERNAL' ? 'search_link' : this.data.source?.connector_type === 'RSS' ? 'rss' : 'jsonld');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [this.data.source?.name ?? '', Validators.required],
    base_url: [this.data.source?.base_url ?? '', [Validators.required, publicUrlValidator()]],
    method: [this.initialMethod],
    start_url: [this.data.source?.configuration.start_url ?? '', [publicUrlValidator()]],
    search_url_template: [this.data.source?.configuration.search_url_template ?? '', [searchTemplateValidator()]],
    collection_interval: [this.data.source?.collection_interval ?? 360],
    is_enabled: [this.data.source?.is_enabled ?? true],
    terms: [false],
  });

  protected readonly method = toSignal(
    this.form.controls.method.valueChanges.pipe(startWith(this.form.controls.method.value)),
    { initialValue: this.initialMethod },
  );
  private readonly templateValue = toSignal(
    this.form.controls.search_url_template.valueChanges.pipe(startWith(this.form.controls.search_url_template.value)),
    { initialValue: '' },
  );

  /** Terms confirmation is needed when adding a collected site, or switching an existing one to collection. */
  protected readonly needsTerms = computed(() => {
    if (this.builtIn || this.method() === 'search_link') return false;
    return this.isNew || this.initialMethod === 'search_link';
  });

  protected readonly preview = computed(() => {
    const t = this.templateValue().trim();
    return t && this.form.controls.search_url_template.valid && /\{keyword\}|\{city\}/.test(t)
      ? fillSearchTemplate(t, 'Laravel', 'Rabat')
      : null;
  });

  protected urlError(control: 'base_url' | 'start_url'): string {
    const c = this.form.controls[control];
    if (c.hasError('required')) return t('srcDialog.enterAddress');
    const problem = c.getError('publicUrl') as UrlProblem | null;
    return problem ? urlProblemMessage(problem) : t('srcDialog.invalidAddress');
  }

  protected templateError(): string {
    const c = this.form.controls.search_url_template;
    if (c.hasError('required')) return t('srcDialog.enterSearch');
    if (c.hasError('placeholder')) return t('srcDialog.needPlaceholder');
    const problem = c.getError('publicUrl') as UrlProblem | null;
    return problem ? urlProblemMessage(problem) : t('srcDialog.invalidAddress');
  }

  /** Method-dependent requirements are applied at submit time, so switching methods never leaves stale errors. */
  private applyConditionalValidators(): void {
    const { start_url, search_url_template, terms } = this.form.controls;
    const link = this.method() === 'search_link';
    // Built-in sources may leave the jobs page empty (the collector then starts from the website).
    start_url.setValidators(link ? [] : this.builtIn ? [publicUrlValidator()] : [Validators.required, publicUrlValidator()]);
    search_url_template.setValidators(link ? [Validators.required, searchTemplateValidator()] : []);
    terms.setValidators(this.needsTerms() ? [Validators.requiredTrue] : []);
    for (const c of [start_url, search_url_template, terms]) c.updateValueAndValidity();
  }

  protected save(): void {
    this.serverError.set(null);
    this.applyConditionalValidators();
    const ignore = this.builtIn ? ['name'] : [];
    const invalid = Object.entries(this.form.controls).some(([k, c]) => !ignore.includes(k) && c.invalid);
    if (invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const link = v.method === 'search_link';
    // Built-in: name and method are fixed (the reader is site-specific); links, interval and on/off can change.
    const request = this.builtIn
      ? this.api.update(this.data.source!.id, {
          base_url: v.base_url.trim(),
          is_enabled: v.is_enabled,
          collection_interval: v.collection_interval,
          configuration: link
            ? { search_url_template: v.search_url_template.trim() }
            : { start_url: v.start_url.trim() || undefined },
        })
      : (() => {
          const input: SourceInput = {
            name: v.name.trim(),
            base_url: v.base_url.trim(),
            collection_interval: link ? 1440 : v.collection_interval,
            is_enabled: v.is_enabled,
            configuration: link
              ? { method: 'search_link', search_url_template: v.search_url_template.trim() }
              : { method: v.method, start_url: v.start_url.trim() },
          };
          return this.isNew ? this.api.create(input) : this.api.update(this.data.source!.id, input);
        })();

    this.busy.set(true);
    request.subscribe({
      next: (saved) => this.ref.close({ saved }),
      error: (err: unknown) => {
        this.busy.set(false);
        this.serverError.set(apiErrorMessage(err, t('srcDialog.saveFailed')));
      },
    });
  }

  protected remove(): void {
    const id = this.data.source!.id;
    this.busy.set(true);
    this.api.delete(id).subscribe({
      next: () => this.ref.close({ deletedId: id }),
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.confirmDelete.set(false);
        this.serverError.set(apiErrorMessage(err));
      },
    });
  }
}
