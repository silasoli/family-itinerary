import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  REQUEST_OTP_THROTTLE,
  VERIFY_OTP_THROTTLE,
} from '../../common/constants/throttler.options';
import { AUTH_ERRORS } from '../constants/auth.errors';
import { LoginResponseDto } from '../dto/login-response.dto';
import { RequestOtpDto } from '../dto/request-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';
import { AuthService } from '../services/auth.service';

@ApiTags('Session')
@Controller('session')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({
    summary: 'Request a login code by email',
    description:
      'Always answers 204, even for an email that is not on the allow list. Answering differently would turn this endpoint into a way of discovering who is allowed in.',
  })
  @ApiNoContentResponse({ description: 'Request accepted.' })
  @ApiBody({ type: RequestOtpDto })
  @Throttle(REQUEST_OTP_THROTTLE)
  @HttpCode(204)
  @Post('/otp')
  public async requestCode(@Body() dto: RequestOtpDto): Promise<void> {
    return this.authService.requestCode(dto);
  }

  @ApiOperation({
    summary: 'Exchange an emailed code for an access token',
    description:
      'The user is created on the first successful login. A wrong code, an expired code, and an email that is not on the allow list all answer identically on purpose.',
  })
  @ApiOkResponse({
    description: 'Authenticated successfully.',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: AUTH_ERRORS.INVALID_LOGIN.getStatus(),
    description:
      'Wrong code, expired code, or an email that is not on the allow list. All three answer identically on purpose.',
  })
  @ApiBody({ type: VerifyOtpDto })
  @Throttle(VERIFY_OTP_THROTTLE)
  @HttpCode(200)
  @Post('/login')
  public async login(@Body() dto: VerifyOtpDto): Promise<LoginResponseDto> {
    return this.authService.verifyCode(dto);
  }
}
