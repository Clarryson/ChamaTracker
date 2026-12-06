import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  ContributionType,
  PaymentMethod,
} from '../../../generated/prisma/client.js';

export class RecordContributionDto {
  @ApiProperty({ description: 'Membership UUID of the contributing member' })
  @IsUUID()
  memberId!: string;

  @ApiProperty({ example: '2000.00' })
  @IsNumberString()
  amount!: string;

  @ApiProperty({ example: '2026-12-06' })
  @IsDateString()
  contributionDate!: string;

  @ApiProperty({ enum: ContributionType, example: 'MONTHLY' })
  @IsEnum(ContributionType)
  contributionType!: ContributionType;

  @ApiProperty({ enum: PaymentMethod, example: 'CASH' })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiPropertyOptional({ example: 'CASH-001' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CorrectContributionDto {
  @ApiPropertyOptional({ example: '2500.00' })
  @IsOptional()
  @IsNumberString()
  amount?: string;

  @ApiPropertyOptional({ example: '2026-12-06' })
  @IsOptional()
  @IsDateString()
  contributionDate?: string;

  @ApiPropertyOptional({ enum: ContributionType })
  @IsOptional()
  @IsEnum(ContributionType)
  contributionType?: ContributionType;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;

  @ApiPropertyOptional({ example: 'Corrected duplicate entry amount' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
