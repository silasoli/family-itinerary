import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDto {
  @ApiProperty({ example: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' })
  id: string;

  @ApiProperty({ example: 'familia@example.com' })
  email: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  constructor(data: LoginResponseDto) {
    this.id = data.id;
    this.email = data.email;
    this.accessToken = data.accessToken;
  }
}
