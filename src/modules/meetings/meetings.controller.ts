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
import type { MeetingStatus } from '../../generated/prisma/client.js';
import {
  CreateMeetingDto,
  RecordAttendanceDto,
  RecordMinutesDto,
  UpdateMeetingDto,
} from './dto/meetings.dto.js';
import { MeetingsService } from './meetings.service.js';

@ApiTags('Meetings')
@ApiBearerAuth()
@Controller()
export class MeetingsController {
  constructor(private readonly meetingsService: MeetingsService) {}

  @Post('groups/:groupId/meetings')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Schedule a group meeting (Secretary / Chairperson)' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: CreateMeetingDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.createMeeting(
      user.id,
      groupId,
      dto,
    );
    return {
      success: true,
      message: 'Meeting scheduled successfully',
      data,
    };
  }

  @Get('groups/:groupId/meetings')
  @ApiOperation({ summary: 'List group meetings' })
  async listGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: MeetingStatus,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.meetingsService.listMeetings(user.id, groupId, {
      page,
      limit,
      status,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('meetings/:id')
  @ApiOperation({ summary: 'Get meeting details' })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.getMeetingById(user.id, id);
    return { success: true, data };
  }

  @Patch('meetings/:id')
  @ApiOperation({ summary: 'Update meeting details (Secretary / Chairperson)' })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.updateMeeting(user.id, id, dto);
    return {
      success: true,
      message: 'Meeting updated successfully',
      data,
    };
  }

  @Delete('meetings/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a meeting (Secretary / Chairperson)' })
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<{ cancelled: boolean }>> {
    await this.meetingsService.cancelMeeting(user.id, id);
    return {
      success: true,
      message: 'Meeting cancelled',
      data: { cancelled: true },
    };
  }

  @Post('meetings/:id/attendance')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record meeting attendance (Secretary / Chairperson)' })
  async recordAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordAttendanceDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.recordAttendance(user.id, id, dto);
    return {
      success: true,
      message: 'Attendance recorded successfully',
      data,
    };
  }

  @Get('meetings/:id/attendance')
  @ApiOperation({ summary: 'Get meeting attendance records' })
  async getAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.getAttendance(user.id, id);
    return { success: true, data };
  }

  @Post('meetings/:id/minutes')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record meeting minutes (Secretary / Chairperson)' })
  async recordMinutes(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordMinutesDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.meetingsService.recordMinutes(user.id, id, dto);
    return {
      success: true,
      message: 'Meeting minutes saved',
      data,
    };
  }
}
