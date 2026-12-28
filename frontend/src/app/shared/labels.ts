import { EN, TKey } from '../core/i18n/en';
import { t } from '../core/i18n/i18n';
import { ApplicationStatus, ContractType, ExperienceLevel, WorkMode } from './models';

// Human-readable labels for API enum values, in the active language (see core/i18n).
// Call these from templates or computed() so the text follows a language switch.
export const EXPERIENCE_LEVELS: readonly ExperienceLevel[] = ['internship', 'junior', 'mid', 'senior'];

export const experienceLabel = (v: ExperienceLevel): string => t(`experience.${v}`);
export const contractLabel = (v: ContractType): string => t(`contract.${v}`);
export const workModeLabel = (v: WorkMode): string => t(`workMode.${v}`);
export const applicationStatusLabel = (v: ApplicationStatus): string => t(`status.${v}`);

/**
 * Label for a raw enum value that arrives as a plain string (filter options, analytics rows).
 * Unknown values are shown as they are, so a new backend value never renders as a blank.
 */
export function enumLabel(kind: 'experience' | 'contract' | 'workMode', value: string): string {
  const key = `${kind}.${value}` as TKey;
  return key in EN ? t(key) : value;
}

export function formatSalary(min: number | null, max: number | null, currency: string | null): string | null {
  if (min == null && max == null) return null;
  const fmt = (n: number) => new Intl.NumberFormat('fr-MA').format(n);
  const cur = currency ?? 'MAD';
  if (min != null && max != null) return `${fmt(min)}–${fmt(max)} ${cur}`;
  return `${fmt((min ?? max) as number)} ${cur}`;
}
