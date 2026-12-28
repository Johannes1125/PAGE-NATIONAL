import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureHttp } from './configure-http';
import { ConfigService } from '@nestjs/config';

// Global serialization patching for Prisma BigInt IDs
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  configureHttp(app);

  const configService = app.get(ConfigService);
  const frontendUrl = configService.get<string>('FRONTEND_URL');

  // Enable CORS for frontend connectivity
  app.enableCors({
    origin: frontendUrl
      ? [frontendUrl, frontendUrl.replace(/\/$/, ''), 'http://localhost:3000']
      : true,
    credentials: true,
  });

  const port = configService.get<number>('PORT') || 8000;

  await app.listen(port, '0.0.0.0');
  console.log(`PAGE NestJS Backend running on: http://localhost:${port}/api`);
}
void bootstrap();
