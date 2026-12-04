import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { HealthResponseDto } from '../dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  public check(): HealthResponseDto {
    return new HealthResponseDto({
      status: 'ok',
      database: this.dataSource.isInitialized ? 'connected' : 'disconnected',
      uptime: Math.floor(process.uptime()),
    });
  }
}
