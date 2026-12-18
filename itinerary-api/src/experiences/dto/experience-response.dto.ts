import { ApiProperty } from '@nestjs/swagger';
import { Experience } from '../entities/experience.entity';

export class ExperienceResponseDto {
  @ApiProperty({ example: '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10' })
  id: string;

  @ApiProperty({ example: 'Fondue no Chez Pierre' })
  title: string;

  @ApiProperty({ example: 'Gramado', type: String, nullable: true })
  place: string | null;

  @ApiProperty({
    example: 'https://chezpierre.com.br',
    type: String,
    nullable: true,
  })
  link: string | null;

  @ApiProperty({ example: 'Reservar antes.', type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ example: false, description: '"Já fomos".' })
  visited: boolean;

  @ApiProperty({ example: '2026-12-17T21:04:11.512Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-17T21:04:11.512Z' })
  updatedAt: Date;

  constructor(experience: Experience) {
    this.id = experience.id;
    this.title = experience.title;
    this.place = experience.place;
    this.link = experience.link;
    this.notes = experience.notes;
    this.visited = experience.visited;
    this.createdAt = experience.createdAt;
    this.updatedAt = experience.updatedAt;
  }
}
