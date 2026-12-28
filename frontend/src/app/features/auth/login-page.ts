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
import { CityPlate } from '../../shared/components/city-plate';
import { User } from '../../shared/models';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, MatFormField, MatLabel, MatInput, MatError, MatButton, MatIconButton, MatIcon, MatCheckbox, MatProgressBar, CityPlate],
  template: `
    <div class="layout">
      <section class="intro">
        <p class="brand">MoroccoTechJobs</p>
        <h1>Every IT job in Morocco, in one search.</h1>
        <p>ReKrute, Emploi.ma, ANAPEC and company career pages, collected and de-duplicated, ranked against your CV.</p>
        <div class="cities" aria-hidden="true">
          @for (c of cities; track c) { <app-city-plate [city]="c" /> }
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
    .layout { min-height: 100vh; display: grid; grid-template-columns: 1.3fr 1fr; }
    .intro { display: flex; flex-direction: column; align-items: flex-start; padding: 40px 56px 0 48px; background: var(--mtj-field); }
    .intro h1 { font-size: clamp(3rem, 1.5rem + 5vw, 6rem); line-height: 0.92; max-width: 11ch; margin: auto 0 20px; }
    .intro > p:not(.brand) { max-width: 52ch; color: var(--mtj-ink-2); }
    .brand { font: 850 2rem/1 var(--mtj-font-tight); }
    .cities { display: flex; align-self: stretch; margin: 48px -56px 0 -48px; }
    .cities app-city-plate { flex: 1 1 auto; padding: 14px 12px; font-size: 1.5rem; }
    .form-side { position: relative; display: grid; align-items: center; padding: 72px 56px 40px; }
    .theme-toggle { position: absolute; top: 28px; right: 32px; }
    .card { position: relative; width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 14px; }
    .bar { position: absolute; top: -16px; left: 0; right: 0; }
    h2 { font-size: 2.75rem; }
    .hint { color: var(--mtj-warning); font-weight: 600; }
    .error { color: var(--mtj-danger); font-weight: 600; }
    button[type='submit'] { height: 48px; margin-top: 4px; }
    .linkish { background: none; border: 0; padding: 0; font: inherit; color: var(--mtj-ink); font-weight: 650; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    .linkish:hover { text-decoration-thickness: 2px; }
    @media (max-width: 860px) {
      .layout { grid-template-columns: minmax(0, 1fr); }
      .intro { padding: 20px 16px 0; }
      .intro h1 { margin-top: 32px; }
      .cities { margin: 28px -16px 0; overflow: hidden; }
      .cities app-city-plate { padding: 8px; font-size: 1.125rem; }
      .form-side { padding: 40px 16px; }
    }
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly mock = isMockApi();
  protected readonly cities = ['Casablanca', 'Rabat', 'Tanger', 'Marrakech', 'Fès', 'Agadir'];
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
