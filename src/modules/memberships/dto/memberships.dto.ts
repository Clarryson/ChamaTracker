import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  GroupRoleCode,
  MembershipStatus,
} from '../../../generated/prisma/client.js';

export class InviteMemberDto {
  @ApiProperty({ example: 'jane@example.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({
    enum: ['CHAIRPERSON', 'TREASURER', 'SECRETARY', 'MEMBER'],
    default: 'MEMBER',
  })
  @IsOptional()
  @IsEnum(GroupRoleCode)
  role?: GroupRoleCode;

  @ApiPropertyOptional({ example: 'Jane Wambui' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fullName?: string;
}

export class AssignRoleDto {
  @ApiProperty({
    enum: ['CHAIRPERSON', 'TREASURER', 'SECRETARY', 'MEMBER'],
    example: 'TREASURER',
  })
  @IsEnum(GroupRoleCode)
  role!: GroupRoleCode;
}

export class UpdateMembershipStatusDto {
  @ApiProperty({ enum: MembershipStatus, example: 'ACTIVE' })
  @IsEnum(MembershipStatus)
  status!: MembershipStatus;

  @ApiPropertyOptional({ example: 'Requested temporary leave' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
