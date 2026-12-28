import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { t } from '../core/i18n/i18n';

/**
 * Client-side check for URLs the user types for a new source.
 *
 * The backend fetches these URLs, so an internal address would let a user make the server
 * probe its own network (SSRF, blueprint §17 "Unsafe external URLs"). This is a fast first
 * filter for clear feedback. The backend MUST validate again after DNS resolution, because
 * a public hostname can still resolve to a private IP.
 */
export type UrlProblem = 'invalid' | 'scheme' | 'credentials' | 'local' | 'private_ip';

const PRIVATE_IPV4 = [
  /^10\./,
  /^127\./,
  /^0\./,
  /^169\.254\./, // link-local, includes cloud metadata 169.254.169.254
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // carrier-grade NAT
];

export function checkPublicUrl(value: string): UrlProblem | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return 'invalid';
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'scheme';
  if (url.username || url.password) return 'credentials';

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return 'local';
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && PRIVATE_IPV4.some((re) => re.test(host))) return 'private_ip';
  if (host.includes(':') && (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80'))) {
    return 'private_ip';
  }
  if (!host.includes('.') && !host.includes(':')) return 'local';
  return null;
}

/** User-facing explanation of a URL problem, in the active language. */
export const urlProblemMessage = (problem: UrlProblem): string => t(`url.${problem}`);

/** Reactive-forms validator: { publicUrl: 'local' } etc. Empty values are left to Validators.required. */
export function publicUrlValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const v = (control.value ?? '').toString().trim();
    if (!v) return null;
    const problem = checkPublicUrl(v);
    return problem ? { publicUrl: problem } : null;
  };
}

/** Search templates must contain at least one placeholder, or every search opens the same page. */
export function searchTemplateValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const v = (control.value ?? '').toString().trim();
    if (!v) return null;
    const problem = checkPublicUrl(v.replace(/\{(keyword|city)\}/g, 'x'));
    if (problem) return { publicUrl: problem };
    return /\{keyword\}|\{city\}/.test(v) ? null : { placeholder: true };
  };
}

/** Builds the search link for a keyword/city, URL-encoding the values. */
export function fillSearchTemplate(template: string, keyword: string, city: string): string {
  return template.replace('{keyword}', encodeURIComponent(keyword)).replace('{city}', encodeURIComponent(city));
}
