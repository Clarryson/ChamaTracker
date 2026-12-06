import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaymentMethod } from '../../../generated/prisma/client.js';

export class RecordRepaymentDto {
  @ApiProperty({ example: '2500.00' })
  @IsNumberString()
  amount!: string;

  @ApiProperty({ example: '2026-12-06' })
  @IsDateString()
  paymentDate!: string;

  @ApiProperty({ enum: PaymentMethod, example: 'CASH' })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiPropertyOptional({ example: 'REPAY-001' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;
}
