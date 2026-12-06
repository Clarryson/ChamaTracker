import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import type { LoanStatus } from '../../generated/prisma/client.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Dashboard & Reports')
@ApiBearerAuth()
@Controller('groups/:groupId')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get role-aware group dashboard summary (Officials)' })
  async getDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getDashboard(user.id, groupId);
    return { success: true, data };
  }

  @Get('financial-summary')
  @ApiOperation({ summary: 'Get group financial summary and monthly breakdown (Officials)' })
  async getFinancialSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getFinancialSummary(
      user.id,
      groupId,
    );
    return { success: true, data };
  }

  @Get('reports/contributions')
  @ApiOperation({ summary: 'Get group contribution report (Officials)' })
  async getContributionsReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getContributionsReport(
      user.id,
      groupId,
      { from, to },
    );
    return { success: true, data };
  }

  @Get('reports/loans')
  @ApiOperation({ summary: 'Get group loan report (Officials)' })
  async getLoansReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('status') status?: LoanStatus,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getLoansReport(user.id, groupId, {
      from,
      to,
      status,
    });
    return { success: true, data };
  }

  @Get('reports/repayments')
  @ApiOperation({ summary: 'Get group loan repayment report (Officials)' })
  async getRepaymentsReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getRepaymentsReport(
      user.id,
      groupId,
      { from, to },
    );
    return { success: true, data };
  }

  @Get('reports/members')
  @ApiOperation({ summary: 'Get member financial report (Chairperson / Treasurer)' })
  async getMembersReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.reportsService.getMembersReport(user.id, groupId);
    return { success: true, data };
  }

  @Get('reports/export')
  @ApiOperation({ summary: 'Export report as CSV or JSON (Officials)' })
  async exportReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('type')
    type: 'contributions' | 'loans' | 'repayments' | 'members' = 'contributions',
    @Query('format') format: 'csv' | 'json' = 'csv',
    @Res() res: Response,
  ): Promise<void> {
    const exported = await this.reportsService.exportReport(
      user.id,
      groupId,
      type,
      format,
    );
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${exported.filename}"`,
    );
    res.send(exported.body);
  }
}
