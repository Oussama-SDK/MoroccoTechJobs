import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatIcon } from '@angular/material/icon';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/interceptors/error.interceptor';
import { isMockApi } from '../../core/mock/mock-api.interceptor';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { User } from '../../shared/models';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, MatFormField, MatLabel, MatInput, MatError, MatButton, MatIconButton, MatIcon, MatCheckbox, MatProgressBar],
  template: `
    <div class="layout">
      <section class="intro" aria-hidden="true">
        <svg class="pattern" viewBox="0 0 240 240">
          <defs>
            <pattern id="zellige" width="60" height="60" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="currentColor" stroke-width="1.2">
                <rect x="16" y="16" width="28" height="28" />
                <rect x="16" y="16" width="28" height="28" transform="rotate(45 30 30)" />
              </g>
            </pattern>
          </defs>
          <rect width="240" height="240" fill="url(#zellige)" />
        </svg>
        <div class="intro-text">
          <p class="brand">MoroccoTech<b>Jobs</b></p>
          <h1>Every IT job in Morocco, in one search.</h1>
          <p>ReKrute, Emploi.ma, ANAPEC and company career pages, collected and de-duplicated, ranked against your CV.</p>
        </div>
      </section>

      <section class="form-side">
        <button
          mat-icon-button
          type="button"
          class="theme-toggle"
          (click)="theme.toggle()"
          [attr.aria-label]="theme.effective() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
        >
          <mat-icon>{{ theme.effective() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
        </button>
        <form [formGroup]="form" (ngSubmit)="submit()" class="card" novalidate>
          @if (busy()) { <mat-progress-bar mode="indeterminate" class="bar" /> }
          <h2>{{ mode() === 'login' ? 'Sign in' : 'Create your account' }}</h2>

          @if (mock) {
            <p class="hint">Demo mode: any email and password signs you in.</p>
          }

          @if (mode() === 'register') {
            <mat-form-field>
              <mat-label>Name</mat-label>
              <input matInput formControlName="name" autocomplete="name" />
              <mat-error>Enter your name.</mat-error>
            </mat-form-field>
          }

          <mat-form-field>
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" autocomplete="email" />
            <mat-error>Enter a valid email address.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Password</mat-label>
            <input
              matInput
              type="password"
              formControlName="password"
              [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
            />
            <mat-error>{{ mode() === 'login' ? 'Enter your password.' : 'Use at least 8 characters.' }}</mat-error>
          </mat-form-field>

          @if (mode() === 'register') {
            <mat-form-field>
              <mat-label>Confirm password</mat-label>
              <input matInput type="password" formControlName="password_confirmation" autocomplete="new-password" />
            </mat-form-field>
          } @else {
            <mat-checkbox formControlName="remember">Keep me signed in</mat-checkbox>
          }

          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

          <button mat-flat-button type="submit" [disabled]="busy()">
            {{ mode() === 'login' ? 'Sign in' : 'Create account' }}
          </button>

          <p class="switch muted">
            @if (mode() === 'login') {
              New here? <button type="button" class="linkish" (click)="toggleMode()">Create an account</button>
            } @else {
              Already registered? <button type="button" class="linkish" (click)="toggleMode()">Sign in</button>
            }
          </p>
        </form>
      </section>
    </div>
  `,
  styles: `
    .layout { min-height: 100vh; display: grid; grid-template-columns: 1.1fr 1fr; }
    .intro {
      position: relative; overflow: hidden;
      background: var(--mtj-brand); color: #fff;
      display: flex; align-items: flex-end; padding: 56px;
    }
    .pattern { position: absolute; inset: 0; width: 100%; height: 100%; color: rgba(255,255,255,0.13); }
    .intro-text { position: relative; max-width: 30rem; }
    .intro h1 { color: #fff; font-size: 2.6rem; line-height: 1.08; font-weight: 800; letter-spacing: -0.025em; margin: 18px 0 14px; }
    .intro p { color: rgba(255,255,255,0.85); font-size: 1.05rem; }
    .brand { font-size: 1.1rem; font-weight: 600; }
    .brand b { color: var(--mtj-saffron); font-weight: 800; }
    .form-side { position: relative; display: grid; place-items: center; padding: 32px 16px; }
    .theme-toggle { position: absolute; top: 16px; right: 16px; }
    .card { position: relative; width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: 12px; }
    .bar { position: absolute; top: -16px; left: 0; right: 0; }
    h2 { font-size: 1.6rem; margin-bottom: 4px; }
    .hint {
      font-size: 0.875rem; padding: 8px 12px; border-radius: var(--mtj-radius-s);
      background: color-mix(in srgb, var(--mtj-saffron) 16%, transparent); color: var(--mtj-saffron-ink);
    }
    .error { color: var(--mtj-danger); font-size: 0.9rem; }
    button[type='submit'] { height: 44px; margin-top: 4px; }
    .switch { text-align: center; font-size: 0.9rem; }
    .linkish { background: none; border: 0; padding: 0; font: inherit; color: var(--mtj-majorelle); font-weight: 600; cursor: pointer; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
      .intro { padding: 32px 20px; min-height: 0; }
      .intro h1 { font-size: 1.8rem; }
    }
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly mock = isMockApi();
  protected readonly theme = inject(ThemeService);

  /** Bound from ?returnUrl= thanks to withComponentInputBinding(). */
  readonly returnUrl = input<string>();

  protected readonly mode = signal<'login' | 'register'>('login');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    password_confirmation: [''],
    remember: [true],
  });

  protected toggleMode(): void {
    const register = this.mode() === 'login';
    this.mode.set(register ? 'register' : 'login');
    this.error.set(null);
    const { name, password } = this.form.controls;
    name.setValidators(register ? [Validators.required] : []);
    password.setValidators(register ? [Validators.required, Validators.minLength(8)] : [Validators.required]);
    name.updateValueAndValidity();
    password.updateValueAndValidity();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (this.mode() === 'register' && v.password !== v.password_confirmation) {
      this.error.set('The passwords don’t match.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);

    const request: Observable<User> =
      this.mode() === 'login'
        ? this.auth.login(v.email, v.password, v.remember)
        : this.auth.register(v.name, v.email, v.password, v.password_confirmation);

    request.subscribe({
      next: () => this.router.navigateByUrl(this.safeReturnUrl()),
      error: (err) => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Sign-in failed. Check your email and password.'));
      },
    });
  }

  /** Only allow in-app paths, never an external URL smuggled through ?returnUrl=. */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') ? url : '/dashboard';
  }
}
