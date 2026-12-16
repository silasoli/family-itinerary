import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status: string;

  @ApiProperty({ example: 'connected' })
  database: string;

  @ApiProperty({ example: 1234, description: 'Process uptime in seconds.' })
  uptime: number;

  constructor(data: HealthResponseDto) {
    this.status = data.status;
    this.database = data.database;
    this.uptime = data.uptime;
  }
}
