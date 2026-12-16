import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthResponseDto } from '../dto/health-response.dto';
import { HealthService } from '../services/health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @ApiOperation({ summary: 'Check whether the API and database are reachable' })
  @ApiOkResponse({ type: HealthResponseDto })
  @Get()
  public check(): HealthResponseDto {
    return this.healthService.check();
  }
}
