import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import { GameService } from '@/game/application/services/game.service';
import { sanitizePlayers } from '@/game/infrastructure/adapters/in/ws/room-payload.mapper';

@Injectable()
export class MatchLoopScheduler {
  private readonly questionTimeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor(private readonly gameService: GameService) {}

  clearRoomTimer(roomId: string): void {
    const existingTimeout = this.questionTimeouts.get(roomId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.questionTimeouts.delete(roomId);
    }
  }

  runGameLoop(server: Server, roomId: string): void {
    setTimeout(() => {
      const qRoom = this.gameService.startQuestion(roomId);
      if (!qRoom) return;

      const currentQ = qRoom.questions[qRoom.currentQuestionIndex];
      const safeQuestion = {
        id: currentQ.id,
        text: currentQ.text,
        timeLimit: currentQ.timeLimit,
        options: currentQ.options.map((o) => ({ id: o.id, text: o.text })),
      };

      server.to(roomId).emit(WS_SERVER_EVENTS.QUESTION_STARTED, {
        status: qRoom.status,
        gameModeId: qRoom.gameModeId,
        question: safeQuestion,
        endTime: qRoom.currentEndTime,
      });

      const timeoutId = setTimeout(() => {
        this.triggerRankingPhase(server, roomId);
      }, currentQ.timeLimit * 1000);

      this.questionTimeouts.set(roomId, timeoutId);
    }, 4000);
  }

  expediteQuestionEnd(server: Server, roomId: string, delayMs = 3000): void {
    try {
      const room = this.gameService.getRoom(roomId);
      if (!this.gameService.allPlayersAnswered(roomId)) return;

      const newEndTime = Date.now() + delayMs;
      if (room.currentEndTime && newEndTime < room.currentEndTime) {
        room.currentEndTime = newEndTime;
        server
          .to(roomId)
          .emit(WS_SERVER_EVENTS.TIME_UPDATE, { endTime: room.currentEndTime });

        if (this.questionTimeouts.has(roomId)) {
          this.clearRoomTimer(roomId);
          const newTimeout = setTimeout(() => {
            this.triggerRankingPhase(server, roomId);
          }, delayMs);
          this.questionTimeouts.set(roomId, newTimeout);
        }
      }
    } catch {
      // Room no longer exists
    }
  }

  triggerRankingPhase(server: Server, roomId: string): void {
    this.clearRoomTimer(roomId);

    try {
      const room = this.gameService.getRoom(roomId);
      const isLastQuestion =
        room.currentQuestionIndex >= room.questions.length - 1;

      if (isLastQuestion) {
        const nRoom = this.gameService.nextQuestion(roomId);
        if (nRoom && nRoom.status === 'FINISHED') {
          server.to(roomId).emit(WS_SERVER_EVENTS.GAME_FINISHED, {
            status: nRoom.status,
            players: sanitizePlayers(nRoom.players.values()).sort(
              (a, b) => b.score - a.score,
            ),
            categoryName: nRoom.categoryName,
          });
        }
        return;
      }
    } catch {
      return;
    }

    const rankingResult = this.gameService.showRanking(roomId);
    if (!rankingResult) return;

    const { room: rRoom, rechargedPlayers } = rankingResult;

    server.to(roomId).emit(WS_SERVER_EVENTS.SHOW_RANKING, {
      status: rRoom.status,
      endTime: rRoom.currentEndTime,
      players: sanitizePlayers(rRoom.players.values()),
    });

    for (const p of rechargedPlayers) {
      if (p.socketId) {
        server
          .to(p.socketId)
          .emit(WS_SERVER_EVENTS.POWER_RECHARGED, { avatarId: p.avatarId });
      }
    }

    setTimeout(() => {
      const nRoom = this.gameService.nextQuestion(roomId);
      if (!nRoom) return;

      if (nRoom.status === 'FINISHED') {
        server.to(roomId).emit(WS_SERVER_EVENTS.GAME_FINISHED, {
          status: nRoom.status,
          players: sanitizePlayers(nRoom.players.values()).sort(
            (a, b) => b.score - a.score,
          ),
          categoryName: nRoom.categoryName,
        });
      } else {
        server.to(roomId).emit(WS_SERVER_EVENTS.GAME_STARTED, {
          status: nRoom.status,
          endTime: nRoom.currentEndTime,
          currentQuestionIndex: nRoom.currentQuestionIndex,
          players: sanitizePlayers(nRoom.players.values()),
        });
        this.runGameLoop(server, roomId);
      }
    }, 5000);
  }
}
