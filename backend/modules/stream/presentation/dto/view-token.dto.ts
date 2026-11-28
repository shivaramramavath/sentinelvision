import { ApiProperty } from '@nestjs/swagger';

export class ViewTokenResponseDto {
  @ApiProperty()
  token!: string;

  @ApiProperty()
  whepUrl!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}
