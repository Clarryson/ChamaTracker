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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import type { ContributionType } from '../../generated/prisma/client.js';
import { ContributionsService } from './contributions.service.js';
import {
  CorrectContributionDto,
  RecordContributionDto,
} from './dto/contributions.dto.js';

@ApiTags('Contributions')
@ApiBearerAuth()
@Controller()
export class ContributionsController {
  constructor(private readonly contributionsService: ContributionsService) {}

  @Post('groups/:groupId/contributions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a member contribution (Treasurer / Chairperson)' })
  async record(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: RecordContributionDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.contributionsService.recordContribution(
      user.id,
      groupId,
      dto,
    );
    return {
      success: true,
      message: 'Contribution recorded successfully',
      data,
    };
  }

  @Get('groups/:groupId/contributions/summary')
  @ApiOperation({ summary: 'Get group contribution summary (Officials)' })
  async getSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.contributionsService.getSummary(user.id, groupId);
    return { success: true, data };
  }

  @Get('groups/:groupId/contributions/arrears')
  @ApiOperation({ summary: 'Get group contribution arrears (Officials)' })
  async getArrears(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.contributionsService.getArrears(user.id, groupId, {
      page,
      limit,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('groups/:groupId/contributions')
  @ApiOperation({ summary: 'List all contributions in a group (Officials)' })
  async listGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('memberId') memberId?: string,
    @Query('contributionType') contributionType?: ContributionType,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.contributionsService.listGroupContributions(
      user.id,
      groupId,
      { page, limit, memberId, contributionType, from, to },
    );
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('contributions/my-contributions')
  @ApiOperation({ summary: 'List personal contribution records' })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.contributionsService.getMyContributions(user.id, {
      page,
      limit,
    });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('contributions/:id')
  @ApiOperation({ summary: 'Get contribution details' })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.contributionsService.getContributionById(
      user.id,
      id,
    );
    return { success: true, data };
  }

  @Patch('contributions/:id')
  @ApiOperation({ summary: 'Correct a contribution record (Treasurer / Chairperson)' })
  async correct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectContributionDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.contributionsService.correctContribution(
      user.id,
      id,
      dto,
    );
    return {
      success: true,
      message: 'Contribution corrected successfully',
      data,
    };
  }
}
