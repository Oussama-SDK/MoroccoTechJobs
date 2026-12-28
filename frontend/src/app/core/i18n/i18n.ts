import { computed, signal } from '@angular/core';
import { EN, TKey } from './en';
import { FR } from './fr';

export type Lang = 'en' | 'fr';
export const LANGS: readonly Lang[] = ['en', 'fr'];

/** Same key as the inline script in index.html, which sets <html lang> before Angular boots. */
export const LANG_STORAGE_KEY = 'mtj.lang';

/** Names shown in the switcher, each written in its own language so anyone can find theirs. */
export const LANG_NAMES: Record<Lang, { name: string; short: string; switchTo: string }> = {
  en: { name: 'English', short: 'EN', switchTo: 'Switch to English' },
  fr: { name: 'Français', short: 'FR', switchTo: 'Passer en français' },
};

const DICTIONARIES: Record<Lang, Record<TKey, string>> = { en: EN, fr: FR };

/** BCP 47 locale for Intl APIs (dates, relative times, plural rules). */
const LOCALES: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR' };

/**
 * Picks the language on first load.
 *
 * Inputs you can use:
 *   - stored:  the user's earlier explicit choice from localStorage (or null if they never chose)
 *   - browser: navigator.languages, e.g. ['fr-FR', 'fr', 'en-US']
 *
 * Things to decide:
 *   - Should an explicit earlier choice always win over the browser setting? (Almost certainly yes.)
 *   - With no stored choice, follow the browser, or default to one language? The job market here
 *     is largely francophone, but many developers run their OS in English.
 *   - Browser lists are ordered by preference: take the first supported one, or only check the first?
 */
export function detectInitialLanguage(stored: string | null, browser: readonly string[]): Lang {
  // TODO(you): implement the rule (5–10 lines). See the questions above.
  // Until then: a stored choice wins, otherwise English.
  void browser;
  return stored === 'fr' ? 'fr' : 'en';
}

function readStored(): string | null {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode)
  }
}

const current = signal<Lang>(
  detectInitialLanguage(readStored(), typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]),
);
syncDocumentLang(current());

/**
 * The active language. Module-level (not only a service) so plain functions such as
 * apiErrorMessage() and the label helpers can translate too. Reading it inside a template,
 * computed() or effect() makes that consumer update when the language changes.
 */
export const lang = current.asReadonly();
export const locale = computed(() => LOCALES[current()]);

export function setLang(next: Lang): void {
  current.set(next);
  syncDocumentLang(next);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    /* storage blocked: the choice lasts for this visit only */
  }
}

/** Screen readers pick their pronunciation from <html lang>. */
function syncDocumentLang(l: Lang): void {
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

/**
 * Translate a key. `{name}` placeholders are replaced from params; placeholders without a
 * matching param are left as they are (some strings show a literal "{keyword}" to the user).
 */
export function t(key: TKey, params?: Record<string, string | number>): string {
  const text = DICTIONARIES[current()][key] ?? EN[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * Keys that come in `.one` / `.other` pairs, e.g. 'market.jobs'. The type parameter matters:
 * a conditional type only distributes over a union when it's applied to a bare type parameter.
 */
type PluralBase<K = TKey> = K extends `${infer B}.one` ? B : never;

const pluralRules = computed(() => new Intl.PluralRules(locale()));

/**
 * Plural-aware translate: picks `<key>.one` or `<key>.other` with the language's own rules
 * (French treats 0 as singular: "0 offre", English doesn't: "0 jobs"). `{count}` is filled in.
 */
export function tn(key: PluralBase, count: number, params?: Record<string, string | number>): string {
  const form = pluralRules().select(count) === 'one' ? 'one' : 'other';
  return t(`${key}.${form}` as TKey, { count, ...params });
}
