import { Injectable } from '@nestjs/common';
import { DEFAULT_POWER_RECHARGE_ROUNDS } from '@quizpit/contracts';
import { PowerService } from './power.service';
import { RoomManagerService } from './room-manager.service';
import { ScoringEngine } from '@/game/domain/services/ScoringEngine';
import type { Player, RoomState } from '@/game/domain/models/room-state.model';

@Injectable()
export class MatchFlowService {
  constructor(
    private readonly roomManager: RoomManagerService,
    private readonly powerService: PowerService,
  ) {}

  startGame(roomId: string, hostId: string): RoomState | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room || room.hostId !== hostId) return null;

    const connectedPlayers = Array.from(room.players.values()).filter(
      (p) => p.connected,
    );
    if (connectedPlayers.length < 2) return null;
    if (room.status !== 'LOBBY') return null;
    if (!room.isQuizReady || room.questions.length === 0) return null;

    this.roomManager.cancelLobbyIdleTimeout(roomId);

    room.status = 'PREPARING';
    room.currentQuestionIndex = 0;
    room.currentEndTime = Date.now() + 4000;
    return room;
  }

  startQuestion(roomId: string): RoomState | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room) return null;

    room.status = 'QUESTION';
    const currentQ = room.questions[room.currentQuestionIndex];
    if (!currentQ) return null;

    for (const player of room.players.values()) {
      player.answered = false;
      player.lastRoundScore = 0;
      player.lastRoundIsCorrect = undefined;
      player.lastRoundPowerPoints = 0;
      player.lastRoundPowerMessage = undefined;
      this.powerService.applyStartQuestionEffects(player);
    }

    room.currentEndTime = Date.now() + currentQ.timeLimit * 1000;
    return room;
  }

  showRanking(
    roomId: string,
  ): { room: RoomState; rechargedPlayers: Player[] } | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room) return null;

    const rechargedPlayers: Player[] = [];
    const completedRounds = room.currentQuestionIndex + 1;

    for (const player of room.players.values()) {
      this.powerService.applyEndQuestionEffects(player);

      const rechargeRounds =
        room.balanceSnapshot?.powers?.[player.avatarId]?.rechargeRounds ??
        DEFAULT_POWER_RECHARGE_ROUNDS;

      if (
        rechargeRounds > 0 &&
        completedRounds % rechargeRounds === 0 &&
        player.powerStatus === 'USED'
      ) {
        player.powerStatus = 'AVAILABLE';
        rechargedPlayers.push(player);
      }
    }

    room.status = 'RANKING';
    room.currentEndTime = Date.now() + 5000;
    return { room, rechargedPlayers };
  }

  nextQuestion(roomId: string): RoomState | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room) return null;

    this.powerService.clearEffects(room);

    room.currentQuestionIndex++;
    if (room.currentQuestionIndex >= room.questions.length) {
      room.status = 'FINISHED';
      room.currentEndTime = null;
      this.roomManager.resetLobbyIdleTimeout(roomId);
    } else {
      room.status = 'PREPARING';
      room.currentEndTime = Date.now() + 4000;
    }
    return room;
  }

  submitAnswer(
    roomId: string,
    deviceId: string,
    answerId: string,
  ): {
    isCorrect: boolean;
    points: number;
    room: RoomState;
    powerRecharged?: boolean;
  } | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room || room.status !== 'QUESTION') return null;

    const player = room.players.get(deviceId);
    if (!player || player.answered) return null;

    player.answered = true;

    const currentQ = room.questions[room.currentQuestionIndex];
    const timeLeft = Math.max(0, (room.currentEndTime || 0) - Date.now());
    if (timeLeft <= 0) {
      return null;
    }

    const option = currentQ.options.find((o) => o.id === answerId);
    const timeLimitMs = currentQ.timeLimit * 1000;
    const timeTakenMs = timeLimitMs - timeLeft;
    const maxPoints = currentQ.maxPoints || 1000;
    const isCorrect = !!option?.isCorrect;

    let points = ScoringEngine.calculateSpeedPoints(
      isCorrect,
      timeLimitMs,
      timeTakenMs,
      maxPoints,
    );

    const modifierResult = this.powerService.calculatePointsModifier(
      room,
      player,
      points,
      timeTakenMs,
      isCorrect,
      maxPoints,
    );
    points = modifierResult.basePoints;
    const powerPoints = modifierResult.powerPoints;

    player.lastRoundScore = points;
    player.lastRoundIsCorrect = isCorrect;
    player.lastRoundPowerPoints =
      (player.lastRoundPowerPoints || 0) + powerPoints;

    if (modifierResult.message) {
      player.lastRoundPowerMessage = player.lastRoundPowerMessage
        ? `${player.lastRoundPowerMessage} | ${modifierResult.message}`
        : modifierResult.message;
    }
    player.score += points + powerPoints;

    return { isCorrect, points, room };
  }

  allPlayersAnswered(roomId: string): boolean {
    const room = this.roomManager.findRoom(roomId);
    if (!room) return false;

    for (const player of room.players.values()) {
      if (player.connected && !player.answered) {
        return false;
      }
    }
    return room.players.size > 0;
  }

  resetRoomToLobby(roomId: string, hostId: string): RoomState | null {
    const room = this.roomManager.findRoom(roomId);
    if (!room || room.hostId !== hostId) return null;

    room.status = 'LOBBY';
    room.currentQuestionIndex = -1;
    room.currentEndTime = null;

    for (const player of room.players.values()) {
      player.score = 0;
      player.answered = false;
      player.powerStatus = 'AVAILABLE';
      player.activeEffects = [];
      player.questionsAnsweredSincePower = 0;
      player.lastRoundScore = 0;
      player.lastRoundIsCorrect = undefined;
      player.lastRoundPowerPoints = 0;
      player.lastRoundPowerMessage = undefined;
    }

    this.roomManager.resetLobbyIdleTimeout(roomId);
    return room;
  }
}
