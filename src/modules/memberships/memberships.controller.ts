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
  Public,
} from '../../common/index.js';
import type { MembershipStatus } from '../../generated/prisma/client.js';
import {
  AssignRoleDto,
  InviteMemberDto,
  UpdateMembershipStatusDto,
} from './dto/memberships.dto.js';
import { MembershipsService } from './memberships.service.js';

@ApiTags('Members & Invitations')
@Controller()
export class MembershipsController {
  constructor(private readonly membershipsService: MembershipsService) {}

  @ApiBearerAuth()
  @Post('groups/:groupId/invitations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Invite a new member to the group (Chairperson only)' })
  async inviteMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: InviteMemberDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.inviteMember(
      user.id,
      groupId,
      dto,
    );
    return {
      success: true,
      message: 'Invitation created successfully',
      data,
    };
  }

  @ApiBearerAuth()
  @Get('groups/:groupId/members')
  @ApiOperation({ summary: 'List group members' })
  async listMembers(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: MembershipStatus,
    @Query('search') search?: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.membershipsService.listMembers(user.id, groupId, {
      page,
      limit,
      status,
      search,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @ApiBearerAuth()
  @Get('groups/:groupId/members/:memberId')
  @ApiOperation({ summary: 'Get member details' })
  async getMemberById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.getMemberById(
      user.id,
      groupId,
      memberId,
    );
    return { success: true, data };
  }

  @ApiBearerAuth()
  @Patch('groups/:groupId/members/:memberId/role')
  @ApiOperation({ summary: 'Assign a role to a group member (Chairperson only)' })
  async assignRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: AssignRoleDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.assignRole(
      user.id,
      groupId,
      memberId,
      dto,
    );
    return {
      success: true,
      message: 'Member role updated',
      data,
    };
  }

  @ApiBearerAuth()
  @Patch('groups/:groupId/members/:memberId/status')
  @ApiOperation({ summary: 'Update membership status (Chairperson only)' })
  async updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMembershipStatusDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.updateStatus(
      user.id,
      groupId,
      memberId,
      dto,
    );
    return {
      success: true,
      message: 'Membership status updated',
      data,
    };
  }

  @ApiBearerAuth()
  @Delete('groups/:groupId/members/:memberId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a member from the group (Chairperson only)' })
  async removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ): Promise<ApiSuccessResponseDto<{ removed: boolean }>> {
    await this.membershipsService.removeMember(user.id, groupId, memberId);
    return {
      success: true,
      message: 'Member removed from group',
      data: { removed: true },
    };
  }

  @Public()
  @Get('invitations/:token')
  @ApiOperation({ summary: 'Preview invitation details by token' })
  async getInvitation(
    @Param('token') token: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.getInvitation(token);
    return { success: true, data };
  }

  @ApiBearerAuth()
  @Post('invitations/:token/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a chama group invitation' })
  async acceptInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('token') token: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.acceptInvitation(user.id, token);
    return {
      success: true,
      message: data.message,
      data,
    };
  }

  @ApiBearerAuth()
  @Post('invitations/:token/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a chama group invitation' })
  async rejectInvitation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('token') token: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.membershipsService.rejectInvitation(user.id, token);
    return {
      success: true,
      message: data.message,
      data,
    };
  }
}
