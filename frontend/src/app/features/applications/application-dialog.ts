import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogRef, MatDialogTitle } from '@angular/material/dialog';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { applicationStatusLabel } from '../../shared/labels';
import { APPLICATION_STATUSES, Application, ApplicationInput } from '../../shared/models';
import { TPipe } from '../../shared/pipes/t.pipe';

export type ApplicationDialogResult = { action: 'save'; changes: ApplicationInput } | { action: 'delete' };

/** <input type="datetime-local"> wants "YYYY-MM-DDTHH:mm" in local time. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

@Component({
  selector: 'app-application-dialog',
  imports: [
    ReactiveFormsModule, RouterLink, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose,
    MatFormField, MatLabel, MatHint, MatInput, MatSelect, MatOption, MatButton, TPipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ app.job.title }}</h2>
    <mat-dialog-content>
      <p class="muted company">
        {{ app.job.company?.name }}, {{ app.job.city }}. <a [routerLink]="['/jobs', app.job.id]" mat-dialog-close>{{ 'appDialog.viewJob' | t }}</a>
      </p>
      <form [formGroup]="form" class="form">
        <mat-form-field>
          <mat-label>{{ 'appDialog.status' | t }}</mat-label>
          <mat-select formControlName="status">
            @for (s of statuses; track s) { <mat-option [value]="s">{{ label(s) }}</mat-option> }
          </mat-select>
        </mat-form-field>
        <div class="two">
          <mat-form-field>
            <mat-label>{{ 'appDialog.appliedOn' | t }}</mat-label>
            <input matInput type="datetime-local" formControlName="applied_at" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>{{ 'appDialog.interview' | t }}</mat-label>
            <input matInput type="datetime-local" formControlName="interview_date" />
          </mat-form-field>
        </div>
        <mat-form-field>
          <mat-label>{{ 'appDialog.notes' | t }}</mat-label>
          <textarea matInput rows="4" formControlName="notes"></textarea>
          <mat-hint>{{ 'appDialog.notesHint' | t }}</mat-hint>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions>
      @if (confirmDelete()) {
        <span class="confirm">{{ 'appDialog.confirmDelete' | t }}</span>
        <button mat-button type="button" (click)="confirmDelete.set(false)">{{ 'common.keep' | t }}</button>
        <button mat-flat-button type="button" class="danger" (click)="remove()">{{ 'common.delete' | t }}</button>
      } @else {
        <button mat-button type="button" class="danger-text" (click)="confirmDelete.set(true)">{{ 'common.delete' | t }}</button>
        <span class="spacer"></span>
        <button mat-button type="button" mat-dialog-close>{{ 'common.cancel' | t }}</button>
        <button mat-flat-button type="button" (click)="save()">{{ 'common.saveChanges' | t }}</button>
      }
    </mat-dialog-actions>
  `,
  styles: `
    .company { margin-bottom: 16px; }
    .form { display: flex; flex-direction: column; gap: 12px; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .spacer { flex: 1; }
    .confirm { margin-right: auto; font-weight: 600; }
    .danger-text { color: var(--mtj-danger); }
    .danger { --mat-button-filled-container-color: var(--mtj-danger); }
    @media (max-width: 520px) { .two { grid-template-columns: 1fr; } }
  `,
})
export class ApplicationDialog {
  protected readonly app = inject<Application>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ApplicationDialog, ApplicationDialogResult>>(MatDialogRef);
  protected readonly statuses = APPLICATION_STATUSES;
  protected readonly label = applicationStatusLabel;
  protected readonly confirmDelete = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    status: this.app.status,
    applied_at: toLocalInput(this.app.applied_at),
    interview_date: toLocalInput(this.app.interview_date),
    notes: this.app.notes ?? '',
  });

  protected save(): void {
    const v = this.form.getRawValue();
    this.ref.close({
      action: 'save',
      changes: {
        status: v.status,
        applied_at: fromLocalInput(v.applied_at),
        interview_date: fromLocalInput(v.interview_date),
        notes: v.notes.trim() || null,
      },
    });
  }

  protected remove(): void {
    this.ref.close({ action: 'delete' });
  }
}
