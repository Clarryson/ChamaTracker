import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { type ApiSuccessResponseDto, Public } from '../../common/index.js';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import {
  RegisterResponseDto,
  type RegisteredUserDto,
} from './dto/register-response.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
}
