import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import {
  CreateGroupDto,
  UpdateGroupDto,
  UpdateGroupSettingsDto,
} from './dto/groups.dto.js';
import { GroupsService } from './groups.service.js';

@ApiTags('Groups')
@ApiBearerAuth()
@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new chama group (creator becomes CHAIRPERSON)' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateGroupDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.createGroup(user.id, dto);
    return {
      success: true,
      message: 'Group created successfully',
      data,
    };
  }

  @Get('my-group')
  @ApiOperation({ summary: 'Get the authenticated user active chama group' })
  async getMyGroup(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.getMyGroup(user.id);
    return { success: true, data };
  }

  @Get(':groupId')
  @ApiOperation({ summary: 'Get group details' })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.getGroupById(user.id, groupId);
    return { success: true, data };
  }

  @Patch(':groupId')
  @ApiOperation({ summary: 'Update group details (Chairperson only)' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: UpdateGroupDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.updateGroup(user.id, groupId, dto);
    return {
      success: true,
      message: 'Group updated successfully',
      data,
    };
  }

  @Get(':groupId/settings')
  @ApiOperation({ summary: 'Get group settings' })
  async getSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.getSettings(user.id, groupId);
    return { success: true, data };
  }

  @Patch(':groupId/settings')
  @ApiOperation({ summary: 'Update group settings (Chairperson only)' })
  async updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: UpdateGroupSettingsDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.groupsService.updateSettings(user.id, groupId, dto);
    return {
      success: true,
      message: 'Group settings updated successfully',
      data,
    };
  }
}
