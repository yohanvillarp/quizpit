import { Module } from '@nestjs/common';
import { GameGateway } from '@/game/infrastructure/adapters/in/ws/game.gateway';
import { MatchLoopScheduler } from '@/game/infrastructure/adapters/in/ws/match-loop.scheduler';
import { GameController } from '@/game/infrastructure/adapters/in/http/game.controller';
import { GameService } from '@/game/application/services/game.service';
import { BalanceRegistryService } from '@/game/application/services/balance-registry.service';
import { RoomManagerService } from '@/game/application/services/room-manager.service';
import { MatchFlowService } from '@/game/application/services/match-flow.service';
import { PowerService } from '@/game/application/services/power.service';
import { QUIZ_CATALOG_PORT } from '@/game/domain/ports/out/quiz-catalog.port';
import { HttpQuizCatalogAdapter } from '@/game/infrastructure/adapters/out/http/http-quiz-catalog.adapter';

@Module({
  controllers: [GameController],
  providers: [
    BalanceRegistryService,
    RoomManagerService,
    MatchFlowService,
    GameService,
    PowerService,
    MatchLoopScheduler,
    GameGateway,
    {
      provide: QUIZ_CATALOG_PORT,
      useClass: HttpQuizCatalogAdapter,
    },
  ],
})
export class GameModule {}
