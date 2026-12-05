import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: 'familia@example.com' })
  @IsEmail({}, { message: 'Esse e-mail não parece válido.' })
  @IsNotEmpty({ message: 'Informe seu e-mail.' })
  email: string;
}
