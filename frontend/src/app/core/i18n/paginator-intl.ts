import { Injectable, Provider, effect } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { lang, t } from './i18n';

/** Paginator labels ("Items per page", "1 – 15 of 120") in the active language. */
@Injectable()
export class I18nPaginatorIntl extends MatPaginatorIntl {
  constructor() {
    super();
    effect(() => {
      lang(); // dependency: re-run on every language switch
      this.itemsPerPageLabel = t('paginator.itemsPerPage');
      this.nextPageLabel = t('paginator.next');
      this.previousPageLabel = t('paginator.previous');
      this.firstPageLabel = t('paginator.first');
      this.lastPageLabel = t('paginator.last');
      this.changes.next(); // tells the paginators to re-render their labels
    });
  }

  override getRangeLabel = (page: number, pageSize: number, length: number): string => {
    if (length === 0 || pageSize === 0) return t('paginator.rangeEmpty', { length });
    const start = page * pageSize;
    const end = Math.min(start + pageSize, length);
    return t('paginator.range', { start: start + 1, end, length });
  };
}

/** Add to the `providers` of any component that shows a <mat-paginator>. */
export const PAGINATOR_I18N: Provider = { provide: MatPaginatorIntl, useClass: I18nPaginatorIntl };
