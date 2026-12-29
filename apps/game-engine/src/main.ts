import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from 'nestjs-pino';
import { resolveCorsOrigins } from '@/shared/infrastructure/config/cors.config';
import { RedisIoAdapter } from '@/game/infrastructure/adapters/in/ws/redis-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.enableShutdownHooks();
  app.enableCors({
    origin: resolveCorsOrigins(),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });
  app.useLogger(app.get(Logger));

  if (process.env.REDIS_ENABLED === 'true' && process.env.REDIS_URL) {
    const redisIoAdapter = new RedisIoAdapter(app);
    await redisIoAdapter.connectToRedis(process.env.REDIS_URL);
    app.useWebSocketAdapter(redisIoAdapter);
  }

  await app.listen(process.env.PORT ?? 3002, '0.0.0.0');
}
void bootstrap();
