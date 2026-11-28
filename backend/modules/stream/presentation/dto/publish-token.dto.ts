import { ApiProperty } from '@nestjs/swagger';

export class PublishTokenResponseDto {
  @ApiProperty()
  token!: string;

  @ApiProperty()
  whipUrl!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty()
  path!: string;
}
