import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewDecisionDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class CompareSightingsDto {
  @IsString()
  sightingA!: string;

  @IsString()
  sightingB!: string;
}
