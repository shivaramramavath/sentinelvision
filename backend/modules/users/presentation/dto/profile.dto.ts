import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ example: 'Alice Investigator' })
  @IsString()
  @Length(2, 80)
  name!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword!: string;

  @ApiProperty()
  @IsString()
  @MinLength(10)
  newPassword!: string;
}

export class ChangePasswordResponseDto {
  @ApiProperty()
  message!: string;
}
