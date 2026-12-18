import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthJwtGuard } from '../../auth/guards/auth-jwt.guard';
import { CreateExperienceDto } from '../dto/create-experience.dto';
import { ExperienceResponseDto } from '../dto/experience-response.dto';
import { UpdateExperienceDto } from '../dto/update-experience.dto';
import { ExperiencesService } from '../services/experiences.service';

const NOT_FOUND_DESCRIPTION =
  'EXP-001: no experience with this id, a malformed id or a deleted experience included.';

const INVALID_DESCRIPTION =
  'VAL-001: every problem with the details, listed together.';

// The id is a plain string, checked by the service: ParseUUIDPipe answers in
// English, and would run before the body is validated.
@ApiTags('Experiences')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'AUTH-003: no token, or a malformed, expired or invalid one.',
})
@UseGuards(AuthJwtGuard)
@Controller('experiences')
export class ExperiencesController {
  constructor(private readonly experiencesService: ExperiencesService) {}

  @ApiOperation({
    summary: 'List the family’s experiences',
    description:
      'The ones not done first, then the done ones; each part by title (Portuguese alphabetical order), then by creation.',
  })
  @ApiOkResponse({ type: ExperienceResponseDto, isArray: true })
  @Get()
  public async findAll(): Promise<ExperienceResponseDto[]> {
    const experiences = await this.experiencesService.findAll();
    return experiences.map((e) => new ExperienceResponseDto(e));
  }

  @ApiOperation({ summary: 'Write down an experience' })
  @ApiCreatedResponse({ type: ExperienceResponseDto })
  @ApiBadRequestResponse({ description: INVALID_DESCRIPTION })
  @HttpCode(201)
  @Post()
  public async create(
    @Body() dto: CreateExperienceDto,
  ): Promise<ExperienceResponseDto> {
    return new ExperienceResponseDto(await this.experiencesService.create(dto));
  }

  @ApiOperation({ summary: 'Open one experience' })
  @ApiOkResponse({ type: ExperienceResponseDto })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @Get(':id')
  public async findOne(
    @Param('id') id: string,
  ): Promise<ExperienceResponseDto> {
    return new ExperienceResponseDto(await this.experiencesService.findOne(id));
  }

  @ApiOperation({
    summary: 'Correct an experience, or mark it as done',
    description:
      'Send only the details to change; { "visited": true } alone is the mark of the list. An absent detail keeps its value. The title or visited sent as null, empty or whitespace is refused; place, link or notes sent so are cleared. An edit that changes nothing returns the experience as it was, updatedAt included.',
  })
  @ApiOkResponse({ type: ExperienceResponseDto })
  @ApiBadRequestResponse({
    description: `${INVALID_DESCRIPTION} Checked before the experience is looked up.`,
  })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @Patch(':id')
  public async update(
    @Param('id') id: string,
    @Body() dto: UpdateExperienceDto,
  ): Promise<ExperienceResponseDto> {
    return new ExperienceResponseDto(
      await this.experiencesService.update(id, dto),
    );
  }

  @ApiOperation({ summary: 'Delete an experience', description: 'For good.' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: NOT_FOUND_DESCRIPTION })
  @HttpCode(204)
  @Delete(':id')
  public async remove(@Param('id') id: string): Promise<void> {
    await this.experiencesService.remove(id);
  }
}
