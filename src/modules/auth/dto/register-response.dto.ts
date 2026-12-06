import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserStatus } from '../../../generated/prisma/client.js';

export class RegisteredUserDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    format: 'uuid',
  })
  id!: string;

  @ApiProperty({ example: 'Amina Wanjiku' })
  fullName!: string;

  @ApiProperty({ example: 'amina@chama.africa' })
  email!: string;

  @ApiPropertyOptional({
    example: '+254712345678',
    nullable: true,
    type: String,
  })
  phoneNumber!: string | null;

  @ApiProperty({
    enum: UserStatus,
    example: UserStatus.PENDING_VERIFICATION,
  })
  status!: UserStatus;

  @ApiProperty({ example: false })
  isEmailVerified!: boolean;

  @ApiProperty({ example: false })
  isPhoneVerified!: boolean;

  @ApiProperty({ example: '2026-12-06T05:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2026-12-06T05:30:00.000Z' })
  updatedAt!: Date;
}

export class RegisterResponseDto {
  @ApiProperty({ example: true })
  success!: true;

  @ApiProperty({ type: RegisteredUserDto })
  data!: RegisteredUserDto;
}
