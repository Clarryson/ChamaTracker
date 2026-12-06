import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ContributionFrequency } from '../../../generated/prisma/client.js';

export class CreateGroupDto {
  @ApiProperty({ example: 'Unity Savings Group' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: 'A community savings group' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ example: 'REG-2026-001' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @ApiPropertyOptional({ example: 'Embu, Kenya' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string;

  @ApiPropertyOptional({ example: 'KES', default: 'KES' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(3)
  currency?: string;

  @ApiProperty({ example: '2000.00' })
  @IsNumberString()
  contributionAmount!: string;

  @ApiProperty({ enum: ContributionFrequency, example: 'MONTHLY' })
  @IsEnum(ContributionFrequency)
  contributionFrequency!: ContributionFrequency;
}

export class UpdateGroupDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumberString()
  contributionAmount?: string;

  @ApiPropertyOptional({ enum: ContributionFrequency })
  @IsOptional()
  @IsEnum(ContributionFrequency)
  contributionFrequency?: ContributionFrequency;
}

export class UpdateGroupSettingsDto {
  @ApiPropertyOptional({ example: '2000.00' })
  @IsOptional()
  @IsNumberString()
  contributionAmount?: string;

  @ApiPropertyOptional({ enum: ContributionFrequency })
  @IsOptional()
  @IsEnum(ContributionFrequency)
  contributionFrequency?: ContributionFrequency;

  @ApiPropertyOptional({ example: '10.00' })
  @IsOptional()
  @IsNumberString()
  defaultInterestRate?: string;

  @ApiPropertyOptional({ example: '3.00' })
  @IsOptional()
  @IsNumberString()
  maxLoanMultiplier?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  maxRepaymentPeriodMonths?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  allowAdvanceRepayment?: boolean;

  @ApiPropertyOptional({ example: '200.00' })
  @IsOptional()
  @IsNumberString()
  lateContributionPenalty?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  minMembersForLoanApproval?: number;
}
