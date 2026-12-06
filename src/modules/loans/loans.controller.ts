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
import type { LoanStatus } from '../../generated/prisma/client.js';
import {
  ApplyLoanDto,
  ApproveLoanDto,
  DisburseLoanDto,
  RejectLoanDto,
} from './dto/loans.dto.js';
import { LoansService } from './loans.service.js';

@ApiTags('Loans')
@ApiBearerAuth()
@Controller()
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Post('groups/:groupId/loans/apply')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a loan application (Group Member)' })
  async apply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: ApplyLoanDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.applyForLoan(user.id, groupId, dto);
    return {
      success: true,
      message: 'Loan application submitted',
      data,
    };
  }

  @Get('groups/:groupId/loans/summary')
  @ApiOperation({ summary: 'Get group loan portfolio summary (Officials)' })
  async getSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.getGroupLoansSummary(user.id, groupId);
    return { success: true, data };
  }

  @Get('groups/:groupId/loans')
  @ApiOperation({ summary: 'List group loan applications and loans (Officials)' })
  async listGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: LoanStatus,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.loansService.listGroupLoans(user.id, groupId, {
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

  @Get('loans/my-loans')
  @ApiOperation({ summary: 'List personal loan history' })
  async getMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.loansService.getMyLoans(user.id, { page, limit });
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('loans/:id')
  @ApiOperation({ summary: 'Get loan details' })
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.getLoanById(user.id, id);
    return { success: true, data };
  }

  @Patch('loans/:id/approve')
  @ApiOperation({ summary: 'Approve a pending loan application (Chairperson only, non-applicant)' })
  async approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveLoanDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.approveLoan(user.id, id, dto);
    return {
      success: true,
      message: 'Loan application approved',
      data,
    };
  }

  @Patch('loans/:id/reject')
  @ApiOperation({ summary: 'Reject a pending loan application (Chairperson only)' })
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLoanDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.rejectLoan(user.id, id, dto);
    return {
      success: true,
      message: 'Loan application rejected',
      data,
    };
  }

  @Post('loans/:id/disburse')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record disbursement for an approved loan (Treasurer / Chairperson)' })
  async disburse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DisburseLoanDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.disburseLoan(user.id, id, dto);
    return {
      success: true,
      message: 'Loan disbursed and activated',
      data,
    };
  }

  @Get('loans/:id/schedule')
  @ApiOperation({ summary: 'Get loan repayment schedule' })
  async getSchedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.loansService.getLoanSchedule(user.id, id);
    return { success: true, data };
  }
}
