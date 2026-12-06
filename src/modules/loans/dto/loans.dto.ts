import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class ApplyLoanDto {
  @ApiProperty({ example: '10000.00' })
  @IsNumberString()
  amount!: string;

  @ApiProperty({ example: 'School fees' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  purpose!: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  @Max(120)
  repaymentPeriod!: number;
}

export class ApproveLoanDto {
  @ApiProperty({ example: '5.00' })
  @IsNumberString()
  interestRate!: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  @Max(120)
  repaymentPeriod!: number;

  @ApiPropertyOptional({ example: 'Approved according to group policy' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  comments?: string;
}

export class RejectLoanDto {
  @ApiProperty({ example: 'Insufficient eligibility according to group policy' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class DisburseLoanDto {
  @ApiPropertyOptional({ example: '2026-12-06' })
  @IsOptional()
  @IsDateString()
  disbursementDate?: string;

  @ApiPropertyOptional({ example: 'DISB-001' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;
}
