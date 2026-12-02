import { Body, Controller, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IsString } from 'class-validator';
import { timingSafeEqual } from 'crypto';
import { Public } from './public.decorator';

class LoginDto {
  @IsString() user: string;
  @IsString() password: string;
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Una sola persona con todos los permisos: usuario y clave vienen de variables de entorno.
@Controller('auth')
export class AuthController {
  constructor(private jwt: JwtService) {}

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto) {
    if (!same(dto.user, process.env.ADMIN_USER!) || !same(dto.password, process.env.ADMIN_PASSWORD!)) {
      throw new UnauthorizedException('Usuario o clave incorrectos');
    }
    return { token: await this.jwt.signAsync({ sub: 'admin' }) };
  }
}
