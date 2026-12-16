import { ApiProperty } from '@nestjs/swagger';

export class ChatAnswerDto {
  @ApiProperty({
    example:
      'Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.',
    description:
      'The AI answer, trimmed, or a fixed text when it could not understand the question.',
  })
  answer: string;
}
