import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import { AnnouncementsService } from './announcements.service.js';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcements.dto.js';

@ApiTags('Announcements')
@ApiBearerAuth()
@Controller()
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Post('groups/:groupId/announcements')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish a group announcement (Secretary / Chairperson)' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: CreateAnnouncementDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.announcementsService.create(user.id, groupId, dto);
    return {
      success: true,
      message: 'Announcement published',
      data,
    };
  }

  @Get('groups/:groupId/announcements')
  @ApiOperation({ summary: 'List group announcements' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.announcementsService.list(user.id, groupId, {
      page,
      limit,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('announcements/:id')
  @ApiOperation({ summary: 'View an announcement' })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.announcementsService.getById(user.id, id);
    return { success: true, data };
  }

  @Patch('announcements/:id')
  @ApiOperation({ summary: 'Update an announcement (Secretary / Chairperson)' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAnnouncementDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.announcementsService.update(user.id, id, dto);
    return {
      success: true,
      message: 'Announcement updated',
      data,
    };
  }

  @Delete('announcements/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an announcement (Secretary / Chairperson)' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<{ deleted: boolean }>> {
    await this.announcementsService.remove(user.id, id);
    return {
      success: true,
      message: 'Announcement deleted',
      data: { deleted: true },
    };
  }
}
