import { Logger } from '@nestjs/common';

export abstract class BaseService {
  protected abstract readonly serviceName: string;
  private _logger?: Logger;

  protected get logger(): Logger {
    if (!this._logger) {
      this._logger = new Logger(this.serviceName);
    }
    return this._logger;
  }
}
