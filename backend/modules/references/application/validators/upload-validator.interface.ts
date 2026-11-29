export interface UploadValidationContext {
  caseId: string;
  buffer: Buffer;
  originalName: string;
  existingUploadedCount: number;
  incomingCount: number;
  skipCountCheck?: boolean;
}

export interface IUploadValidator {
  setNext(next: IUploadValidator): IUploadValidator;
  validate(ctx: UploadValidationContext): Promise<void>;
}

export abstract class BaseUploadValidator implements IUploadValidator {
  private next?: IUploadValidator;

  setNext(next: IUploadValidator): IUploadValidator {
    this.next = next;
    return next;
  }

  async validate(ctx: UploadValidationContext): Promise<void> {
    await this.check(ctx);
    if (this.next) {
      await this.next.validate(ctx);
    }
  }

  protected abstract check(ctx: UploadValidationContext): Promise<void>;
}
