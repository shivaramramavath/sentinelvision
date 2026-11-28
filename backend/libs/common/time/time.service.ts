import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../configuration/configuration.module.js';
import type { AppConfig } from '../../configuration/env.schema.js';

/**
 * All stored, event, and API timestamps are UTC.
 * TimeService derives local display strings from SITE_TIMEZONE at read time only.
 */
@Injectable()
export class TimeService {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  toLocalDate(
    utc: Date | string,
    timeZone = this.config.SITE_TIMEZONE,
  ): string {
    const date = typeof utc === 'string' ? new Date(utc) : utc;
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  }
}
