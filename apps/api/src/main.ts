import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { throttleConfig } from '@whitebank/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { seed } from './seed/seed';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Trust X-Forwarded-For only for a known number of proxy hops; 0 (the default) ignores it, so the rate limit keys on
  // the real connection and a client cannot fake its address (design D2, John's choice until the hop count is known).
  app.set('trust proxy', throttleConfig().trustProxy);
  app.setGlobalPrefix('api');
  // Back office (3000), admin console (3002) and customer site (3003). Comma-separated list in WEB_ORIGINS.
  const origins = (process.env.WEB_ORIGINS ?? process.env.WEB_ORIGIN ?? 'http://localhost:3000,http://localhost:3002,http://localhost:3003').split(',').map((o) => o.trim());
  app.enableCors({ origin: origins });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('WhiteBank Lending API').setVersion('0.0.1').build(),
  );
  SwaggerModule.setup('api/docs', app, doc);

  // Reference data (users, product, rule set, applicants) is upserted on boot; case data is never touched.
  await seed(app.get(DataSource));
  await app.listen(Number(process.env.PORT ?? 3001));
}
void bootstrap();
