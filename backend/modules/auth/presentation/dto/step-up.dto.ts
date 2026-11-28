import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

export class StepUpDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit code' })
  otp?: string;
}

export class StepUpResponseDto {
  @ApiProperty()
  verified!: boolean;

  @ApiProperty()
  expiresIn!: number;
}

export class StepUpOtpSentDto {
  @ApiProperty()
  message!: string;
}
