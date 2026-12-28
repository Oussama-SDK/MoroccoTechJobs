import { Injectable, Provider, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TKey } from './en';
import { lang, t } from './i18n';

const APP_NAME = 'MoroccoTechJobs';

/**
 * Route `title`s are translation keys (e.g. 'nav.jobs'). This turns them into
 * "Rechercher des offres · MoroccoTechJobs", and rewrites the tab title on a language switch.
 */
@Injectable()
class I18nTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private key: string | undefined;

  constructor() {
    super();
    effect(() => {
      lang(); // dependency: re-run on every language switch
      this.apply();
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.key = this.buildTitle(snapshot);
    this.apply();
  }

  private apply(): void {
    this.title.setTitle(this.key ? `${t(this.key as TKey)} · ${APP_NAME}` : APP_NAME);
  }
}

/**
 * App-wide i18n providers. Paginator labels are provided by the page that uses a paginator
 * (see paginator-intl.ts), so Material's paginator stays out of the initial bundle.
 */
export function provideI18n(): Provider[] {
  return [{ provide: TitleStrategy, useClass: I18nTitleStrategy }];
}
