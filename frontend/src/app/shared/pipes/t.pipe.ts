import { Pipe, PipeTransform } from '@angular/core';
import { TKey } from '../../core/i18n/en';
import { t } from '../../core/i18n/i18n';

/**
 * {{ 'nav.dashboard' | t }} or {{ 'apps.updated' | t: { when: x } }}.
 *
 * Impure on purpose: a pure pipe only re-runs when its arguments change, so it would keep
 * showing the old language after a switch. The lookup is a property read, so running it on
 * every change detection costs next to nothing.
 */
@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  transform(key: TKey, params?: Record<string, string | number>): string {
    return t(key, params);
  }
}
