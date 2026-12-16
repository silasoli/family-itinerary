import { ApiProperty } from '@nestjs/swagger';

export class ChatAnswerDto {
  @ApiProperty({
    example:
      'Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.',
    description:
      'The AI answer, trimmed, or a fixed text when it could not understand the question. It ends with "Previsão: Open-Meteo." when it gives the weather, and with "Encontrei na internet. Confira antes de ir." when it comes from a web search.',
  })
  answer: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'https://www.google.com/maps/dir/?api=1&destination=Restaurante+Amado%2C+Salvador&travelmode=driving',
    description:
      'A Google Maps link with the way by car, from where the phone is, to the appointment the question wants to go to. Null when the question is not about going somewhere, or the appointment has no address and no place.',
  })
  directionsUrl: string | null;
}
