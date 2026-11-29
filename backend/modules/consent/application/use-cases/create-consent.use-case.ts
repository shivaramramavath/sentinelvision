import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { CameraConsentStatusDto } from '../dto/consent.dto.js';
import {
  ConsentService,
  type UpsertConsentInput,
} from '../services/consent.service.js';

@Injectable()
export class CreateConsentUseCase extends BaseUseCase<
  UpsertConsentInput,
  CameraConsentStatusDto
> {
  protected readonly useCaseName = CreateConsentUseCase.name;

  constructor(private readonly consentService: ConsentService) {
    super();
  }

  protected async run(
    input: UpsertConsentInput,
  ): Promise<CameraConsentStatusDto> {
    return this.consentService.createOrRenew(input);
  }
}
