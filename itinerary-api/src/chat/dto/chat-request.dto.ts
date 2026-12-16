import { IsNotEmpty, IsString } from 'class-validator';
import { requestField } from '../../common/validation/fields';
import { MaxCodePoints, Trim } from '../../common/validation/validators';

const MESSAGE_MAX_LENGTH = 500;
const MISSING = 'Escreva uma mensagem.';

export class ChatRequestDto {
  @requestField(
    {},
    {
      example: 'O que temos amanhã?',
      minLength: 1,
      maxLength: MESSAGE_MAX_LENGTH,
      description: 'The question, trimmed. Line breaks are allowed.',
    },
    Trim(),
    IsNotEmpty({ message: MISSING }),
    IsString({ message: MISSING }),
    MaxCodePoints(MESSAGE_MAX_LENGTH, {
      message: 'A mensagem pode ter até 500 caracteres.',
    }),
  )
  message: string;
}
