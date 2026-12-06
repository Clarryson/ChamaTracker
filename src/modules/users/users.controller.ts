import { Body, Controller, Get, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import { ChangePasswordDto, UpdateProfileDto } from './dto/users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  async getMe(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.usersService.getMe(user.id);
    return { success: true, data };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user profile' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.usersService.updateMe(user.id, dto);
    return {
      success: true,
      message: 'Profile updated successfully',
      data,
    };
  }

  @Patch('me/password')
  @ApiOperation({ summary: 'Change authenticated user password' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<ApiSuccessResponseDto<{ updated: boolean }>> {
    await this.usersService.changePassword(user.id, dto);
    return {
      success: true,
      message: 'Password updated successfully',
      data: { updated: true },
    };
  }

  @Get('me/activity')
  @ApiOperation({ summary: 'Get personal activity history' })
  async getMyActivity(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.usersService.getMyActivity(user.id, {
      page,
      limit,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('me/financial-summary')
  @ApiOperation({ summary: 'Get personal member financial summary' })
  async getMyFinancialSummary(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.usersService.getMyFinancialSummary(user.id);
    return { success: true, data };
  }
}
