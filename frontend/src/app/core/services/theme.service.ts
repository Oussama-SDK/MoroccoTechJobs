import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'system' | 'light' | 'dark';
export type EffectiveTheme = 'light' | 'dark';

/** Same key as the inline script in index.html, which applies the theme before Angular boots. */
export const THEME_STORAGE_KEY = 'mtj.theme';

/**
 * Appearance setting. "system" follows the OS (prefers-color-scheme); "light"/"dark" override it
 * by setting data-theme on <html>, which styles.scss gives priority over the media query.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly media = matchMedia('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media.matches);

  readonly mode = signal<ThemeMode>(this.readStored());

  /** The theme actually on screen; charts re-render when it changes. */
  readonly effective = computed<EffectiveTheme>(() => {
    const m = this.mode();
    if (m === 'system') return this.systemDark() ? 'dark' : 'light';
    return m;
  });

  constructor() {
    this.media.addEventListener('change', (e) => this.systemDark.set(e.matches));

    effect(() => {
      const m = this.mode();
      if (m === 'system') delete this.root.dataset['theme'];
      else this.root.dataset['theme'] = m;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, m);
      } catch {
        /* storage blocked (private mode): the choice lasts for this visit only */
      }
    });
  }

  /** Quick switch in the top bar: flips whatever is currently on screen. */
  toggle(): void {
    this.mode.set(this.effective() === 'dark' ? 'light' : 'dark');
  }

  private readStored(): ThemeMode {
    try {
      const v = localStorage.getItem(THEME_STORAGE_KEY);
      return v === 'light' || v === 'dark' ? v : 'system';
    } catch {
      return 'system';
    }
  }
}
