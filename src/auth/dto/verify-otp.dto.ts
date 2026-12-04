import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsNumberString, Length } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: 'familia@example.com' })
  @IsNotEmpty({ message: 'Informe seu e-mail.' })
  @IsEmail({}, { message: 'Esse e-mail não parece válido.' })
  email: string;

  @ApiProperty({ example: '482913', minLength: 6, maxLength: 6 })
  @IsNotEmpty({ message: 'Informe o código.' })
  @IsNumberString({}, { message: 'O código tem apenas números.' })
  @Length(6, 6, { message: 'O código tem 6 dígitos.' })
  code: string;
}
