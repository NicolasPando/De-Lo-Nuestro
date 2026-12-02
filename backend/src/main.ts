import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { migrateLegacy } from './migrate-legacy';

async function bootstrap() {
  for (const key of ['DATABASE_URL', 'JWT_SECRET', 'ADMIN_USER', 'ADMIN_PASSWORD']) {
    if (!process.env[key]) throw new Error(`Falta la variable de entorno ${key}`);
  }
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: (process.env.FRONTEND_URL ?? '')
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await migrateLegacy(app.get(DataSource));
  await app.listen(process.env.PORT ?? 3001, '0.0.0.0');
}
bootstrap();
