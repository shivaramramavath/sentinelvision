export class BaseException extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 500,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class InfraError extends BaseException {
  constructor(
    code: string,
    public readonly vendor: string,
    public readonly retryable: boolean,
    public readonly cause?: unknown,
    message?: string,
  ) {
    super(code, message ?? `${vendor} error: ${code}`, retryable ? 503 : 502);
  }
}
