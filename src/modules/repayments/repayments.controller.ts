import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
} from '../../common/index.js';
import { RecordRepaymentDto } from './dto/repayments.dto.js';
import { RepaymentsService } from './repayments.service.js';

@ApiTags('Loan Repayments')
@ApiBearerAuth()
@Controller('loans/:id')
export class RepaymentsController {
  constructor(private readonly repaymentsService: RepaymentsService) {}

  @Post('repayments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Record a loan repayment (Treasurer / Chairperson)' })
  async record(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) loanId: string,
    @Body() dto: RecordRepaymentDto,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.repaymentsService.recordRepayment(
      user.id,
      loanId,
      dto,
    );
    return {
      success: true,
      message: 'Repayment recorded successfully',
      data,
    };
  }

  @Get('repayments')
  @ApiOperation({ summary: 'List repayments for a loan' })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) loanId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const result = await this.repaymentsService.listRepayments(
      user.id,
      loanId,
      { page, limit },
    );
    return {
      success: true,
      data: result.data,
      meta: result.meta,
    };
  }

  @Get('balance')
  @ApiOperation({ summary: 'Get authoritative outstanding loan balance' })
  async getBalance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) loanId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.repaymentsService.getBalance(user.id, loanId);
    return { success: true, data };
  }

  @Get('statement')
  @ApiOperation({ summary: 'Get full loan statement (details, balance, repayments, schedule)' })
  async getStatement(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) loanId: string,
  ): Promise<ApiSuccessResponseDto<unknown>> {
    const data = await this.repaymentsService.getStatement(user.id, loanId);
    return { success: true, data };
  }
}
