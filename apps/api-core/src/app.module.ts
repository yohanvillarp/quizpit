import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { DatabaseModule } from './infrastructure/database/database.module';
import { QuizModule } from './quiz/quiz.module';
import { AvatarModule } from './avatar/avatar.module';
import { TimeController } from './shared/infrastructure/web/time.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty' }
            : undefined,
      },
    }),
    DatabaseModule,
    QuizModule,
    AvatarModule,
  ],
  controllers: [TimeController],
  providers: [],
})
export class AppModule {}
