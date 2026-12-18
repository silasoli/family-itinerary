import {
  Body,
  Controller,
  Header,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthJwtGuard } from '../../auth/guards/auth-jwt.guard';
import { CHAT_THROTTLE } from '../../common/constants/throttler.options';
import { ChatAnswerDto } from '../dto/chat-answer.dto';
import { ChatRequestDto } from '../dto/chat-request.dto';
import { ChatService } from '../services/chat.service';

@ApiTags('Trips')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('trips')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @ApiOperation({
    summary: 'Ask a question about a trip',
    description:
      'Answers one question through an AI that calls read-only tools for the trip, its appointments, the weather forecast and the internet, in up to 5 rounds. It only reads: nothing is saved, neither the question nor the answer.',
  })
  @ApiBody({ type: ChatRequestDto })
  @ApiOkResponse({
    type: ChatAnswerDto,
    description:
      'The answer, or a fixed text when the AI gave an empty or cut answer.',
  })
  @ApiTooManyRequestsResponse({
    description:
      'REQ-001: more than 10 chat requests in a minute from the same IP address.',
  })
  @ApiBadRequestResponse({
    description:
      'VAL-001: the message is missing, empty, whitespace only, not a text or over 500 characters; the history is not a list of at most 10 exchanges, each with a question of up to 500 characters and an answer of up to 2,000; or the body has another field.',
  })
  @ApiNotFoundResponse({
    description: 'TRIP-001: no trip with this id, a malformed id included.',
  })
  @ApiServiceUnavailableResponse({
    description:
      'CHAT-001: the AI is not configured, unreachable, over its rate or spending limit, failing, or slower than 25 seconds, its tool rounds and web searches included.',
  })
  @Throttle(CHAT_THROTTLE)
  // The answer may hold booking codes and links: no cache along the way
  // should keep a copy.
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  @Post(':id/chat')
  public async ask(
    @Param('id') id: string,
    @Body() dto: ChatRequestDto,
  ): Promise<ChatAnswerDto> {
    return this.chatService.answer(id, dto.message, dto.history ?? []);
  }
}
