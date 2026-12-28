import { Pipe, PipeTransform, computed } from '@angular/core';
import { locale, t } from '../../core/i18n/i18n';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** One formatter per language, rebuilt only when the language changes. */
const rtf = computed(() => new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }));

/**
 * "3 days ago" / "il y a 3 jours", "in 2 hours" / "dans 2 heures".
 * Impure so it re-renders after a language switch (the input string itself doesn't change).
 */
@Pipe({ name: 'relativeTime', pure: false })
export class RelativeTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    const seconds = (new Date(value).getTime() - Date.now()) / 1000;
    for (const [unit, size] of UNITS) {
      if (Math.abs(seconds) >= size) return rtf().format(Math.round(seconds / size), unit);
    }
    return t('common.justNow');
  }
}
