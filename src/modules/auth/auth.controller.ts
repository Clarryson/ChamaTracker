import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Optional,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  type ApiSuccessResponseDto,
  type AuthenticatedUser,
  CurrentUser,
  Public,
} from '../../common/index.js';
import { AppConfigService } from '../../config/app-config.service.js';
import { AuthService, type AuthUserProfile } from './auth.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import {
  RegisterResponseDto,
  type RegisteredUserDto,
} from './dto/register-response.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

const REFRESH_COOKIE_NAME = 'chama_refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly configService?: AppConfigService,
  ) {}

  private setRefreshCookie(res: Response, token: string): void {
    const isProd = this.configService?.isProduction ?? false;
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      maxAge: REFRESH_COOKIE_MAX_AGE_MS,
      path: '/',
    });
  }

  private clearRefreshCookie(res: Response): void {
    const isProd = this.configService?.isProduction ?? false;
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
    });
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new Chama Africa user account' })
  @ApiBody({ type: RegisterDto })
  @ApiCreatedResponse({
    type: RegisterResponseDto,
    description: 'User account created without exposing password hash',
  })
  @ApiBadRequestResponse({
    description: 'Validation failed for registration input',
  })
  @ApiConflictResponse({
    description: 'Email or phone number is already registered',
  })
  async register(
    @Body() dto: RegisterDto,
  ): Promise<ApiSuccessResponseDto<RegisteredUserDto>> {
    const user = await this.authService.register(dto);
    return {
      success: true,
      data: user,
    };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Login successful, returns access token and user' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<
    ApiSuccessResponseDto<{ accessToken: string; user: AuthUserProfile }>
  > {
    const result = await this.authService.login(dto);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      success: true,
      message: 'Login successful',
      data: {
        accessToken: result.accessToken,
        user: result.user,
      },
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh JWT access token using refresh cookie' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body?: { refreshToken?: string },
  ): Promise<ApiSuccessResponseDto<{ accessToken: string }>> {
    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const token = cookies[REFRESH_COOKIE_NAME] ?? body?.refreshToken;
    const result = await this.authService.refresh(token);
    this.setRefreshCookie(res, result.refreshToken);
    return {
      success: true,
      message: 'Token refreshed successfully',
      data: { accessToken: result.accessToken },
    };
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log out and revoke active refresh token' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccessResponseDto<{ loggedOut: boolean }>> {
    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    await this.authService.logout(user.id, cookies[REFRESH_COOKIE_NAME]);
    this.clearRefreshCookie(res);
    return {
      success: true,
      message: 'Logged out successfully',
      data: { loggedOut: true },
    };
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get the currently authenticated user profile' })
  async me(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ApiSuccessResponseDto<AuthUserProfile>> {
    const profile = await this.authService.me(user.id);
    return {
      success: true,
      data: profile,
    };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password reset token' })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<ApiSuccessResponseDto<{ message: string; resetToken?: string }>> {
    const result = await this.authService.forgotPassword(dto);
    return {
      success: true,
      message: result.message,
      data: result,
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset user password with a valid reset token' })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<ApiSuccessResponseDto<{ message: string }>> {
    const result = await this.authService.resetPassword(dto);
    return {
      success: true,
      message: result.message,
      data: result,
    };
  }
}
