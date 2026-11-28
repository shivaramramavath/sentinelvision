import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { DEVICE_REPOSITORY } from '../../../devices/devices.tokens.js';
import { ApprovalStatus } from '../../../devices/domain/enums/approval-status.enum.js';
import type { IDeviceRepository } from '../../../devices/domain/interfaces/camera-device-repository.interface.js';
import type {
  IPublishTokenService,
  PublishTokenResult,
} from '../../domain/interfaces/publish-token-service.interface.js';
import { PUBLISH_TOKEN_SERVICE } from '../../stream.tokens.js';

export interface IssuePublishTokenCommand {
  userId: string;
  deviceId: string;
}

@Injectable()
export class IssuePublishTokenUseCase extends BaseUseCase<
  IssuePublishTokenCommand,
  PublishTokenResult
> {
  protected readonly useCaseName = IssuePublishTokenUseCase.name;

  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
    @Inject(PUBLISH_TOKEN_SERVICE)
    private readonly publishTokenService: IPublishTokenService,
  ) {
    super();
  }

  protected async run(
    command: IssuePublishTokenCommand,
  ): Promise<PublishTokenResult> {
    const device = await this.deviceRepo.findById(command.deviceId);
    if (!device || device.deletedAt) {
      throw new AppException(
        'DEVICE_NOT_FOUND',
        `Device ${command.deviceId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }

    if (device.ownerId !== command.userId) {
      throw new AppException(
        'DEVICE_FORBIDDEN',
        'You do not own this device',
        HttpStatus.FORBIDDEN,
      );
    }

    if (device.approvalStatus !== ApprovalStatus.Approved || !device.cameraId) {
      throw new AppException(
        'DEVICE_NOT_APPROVED',
        'Device is not approved or has been revoked',
        HttpStatus.FORBIDDEN,
      );
    }

    return this.publishTokenService.issue(
      command.userId,
      device.id,
      device.cameraId,
    );
  }
}
