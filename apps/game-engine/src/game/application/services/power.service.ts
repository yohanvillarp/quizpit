import { Injectable, BadRequestException } from '@nestjs/common';
import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { RoomState, Player } from './game.service';
import { GAME_MODES } from '@/game/domain/models/game-mode';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import { FoxPowerStrategy } from '@/game/application/powers/strategies/fox.power';
import { OwlPowerStrategy } from '@/game/application/powers/strategies/owl.power';
import { BearPowerStrategy } from '@/game/application/powers/strategies/bear.power';
import { CatPowerStrategy } from '@/game/application/powers/strategies/cat.power';
import { RabbitPowerStrategy } from '@/game/application/powers/strategies/rabbit.power';
import { DogPowerStrategy } from '@/game/application/powers/strategies/dog.power';
import { GalloPowerStrategy } from '@/game/application/powers/strategies/gallo.power';
import { DragonPowerStrategy } from '@/game/application/powers/strategies/dragon.power';
import { BatPowerStrategy } from '@/game/application/powers/strategies/bat.power';
import { PeacockPowerStrategy } from '@/game/application/powers/strategies/peacock.power';
import { ChameleonPowerStrategy } from '@/game/application/powers/strategies/chameleon.power';
import { DuckPowerStrategy } from '@/game/application/powers/strategies/duck.power';
import { MedusaPowerStrategy } from '@/game/application/powers/strategies/medusa.power';

export interface PowerActivationPayload {
  roomId: string;
  sourceId: string;
  targetId?: string;
}

export interface PowerResult {
  success: boolean;
  message?: string;
  broadcastEvents?: { event: string; data: unknown }[];
  unicastEvents?: { socketId: string; event: string; data: unknown }[];
  usedAvatarId?: string;
  suppressDefaultAnimation?: boolean;
}

@Injectable()
export class PowerService {
  private readonly strategies: Map<string, IPowerStrategy> = new Map();

  constructor() {
    this.registerStrategy(new FoxPowerStrategy());
    this.registerStrategy(new OwlPowerStrategy());
    this.registerStrategy(new BearPowerStrategy());
    this.registerStrategy(new CatPowerStrategy());
    this.registerStrategy(new RabbitPowerStrategy());
    this.registerStrategy(new DogPowerStrategy());
    this.registerStrategy(new GalloPowerStrategy());
    this.registerStrategy(new DragonPowerStrategy());
    this.registerStrategy(new BatPowerStrategy());
    this.registerStrategy(new PeacockPowerStrategy());
    this.registerStrategy(new DuckPowerStrategy());
    this.registerStrategy(new MedusaPowerStrategy());
    this.registerStrategy(
      new ChameleonPowerStrategy((id: string) => this.strategies.get(id)),
    );
  }

  registerStrategy(strategy: IPowerStrategy) {
    this.strategies.set(strategy.avatarId, strategy);
  }

  activatePower(room: RoomState, payload: PowerActivationPayload): PowerResult {
    if (room.status !== 'QUESTION') {
      throw new BadRequestException(
        'Los poderes solo se pueden usar durante una pregunta activa',
      );
    }

    const gameModeConfig = GAME_MODES[room.gameModeId];
    if (!gameModeConfig?.features.powersEnabled) {
      throw new BadRequestException(
        'Los poderes están deshabilitados en este modo de juego',
      );
    }

    const { sourceId, targetId } = payload;
    const sourcePlayer = room.players.get(sourceId);

    if (!sourcePlayer) {
      throw new BadRequestException('Jugador no encontrado');
    }

    if (sourcePlayer.powerStatus === 'USED') {
      throw new BadRequestException('El poder ya fue utilizado');
    }

    if (
      sourcePlayer.activeEffects.some((e) => e.startsWith('silenced_by_gallo'))
    ) {
      throw new BadRequestException(
        'Estás silenciado por el Gallo en esta ronda',
      );
    }

    let targetPlayer: Player | undefined;
    if (targetId) {
      targetPlayer = room.players.get(targetId);
      if (!targetPlayer) {
        throw new BadRequestException('Objetivo no encontrado');
      }

      if (
        targetPlayer.avatarId === 'chameleon' &&
        sourcePlayer.avatarId === 'fox'
      ) {
        sourcePlayer.powerStatus = 'USED';
        return {
          success: false,
          message: '¡El Camaleón se camufló y evadió tu ataque!',
          broadcastEvents: [
            {
              event: WS_SERVER_EVENTS.POWER_ACTIVATED,
              data: { sourceId, avatarId: sourcePlayer.avatarId, targetId },
            },
          ],
          unicastEvents: [],
        };
      }
    }

    const avatarId = sourcePlayer.avatarId;
    const balanceConfig = room.balanceSnapshot?.powers?.[avatarId];
    if (balanceConfig && !balanceConfig.isEnabled) {
      throw new BadRequestException(
        'Este poder está deshabilitado temporalmente por balance',
      );
    }

    const strategy = this.strategies.get(avatarId);

    if (!strategy) {
      throw new BadRequestException(
        'Poder no implementado o avatar sin poder asignado',
      );
    }

    const wasChameleonPhase1 =
      avatarId === 'chameleon' && !sourcePlayer.copiedAvatarId;
    const strategyResult = strategy.activate(
      room,
      sourcePlayer,
      targetPlayer,
      payload,
    );

    sourcePlayer.powerStatus =
      wasChameleonPhase1 && sourcePlayer.copiedAvatarId ? 'AVAILABLE' : 'USED';

    const broadcastEvents: { event: string; data: unknown }[] = [];
    if (!strategyResult.suppressDefaultAnimation) {
      broadcastEvents.push({
        event: WS_SERVER_EVENTS.POWER_ACTIVATED,
        data: {
          sourceId,
          avatarId: strategyResult.usedAvatarId || avatarId,
          targetId,
        },
      });
    }
    if (strategyResult.broadcastEvents) {
      broadcastEvents.push(...strategyResult.broadcastEvents);
    }

    return {
      success: strategyResult.success,
      message: strategyResult.message,
      broadcastEvents,
      unicastEvents: strategyResult.unicastEvents || [],
    };
  }

  applyStartQuestionEffects(_player: Player) {
    // Reserved for start-of-question passive hooks
  }

  applyEndQuestionEffects(_player: Player) {
    // Reserved for end-of-question passive hooks
  }

  clearEffects(room: RoomState) {
    for (const player of room.players.values()) {
      const newEffects: string[] = [];
      for (const effect of player.activeEffects) {
        if (effect.startsWith('silenced_by_gallo_')) {
          const duration = parseInt(
            effect.replace('silenced_by_gallo_', '') || '1',
            10,
          );
          if (duration > 1) {
            newEffects.push(`silenced_by_gallo_${duration - 1}`);
          }
        }
      }
      player.activeEffects = newEffects;
    }
  }

  calculatePointsModifier(
    room: RoomState,
    player: Player,
    basePoints: number,
    timeTakenMs: number,
    isCorrect: boolean,
    maxPoints: number = 1000,
  ): { basePoints: number; powerPoints: number; message?: string } {
    let powerPoints = 0;
    const messages: string[] = [];

    const gameModeConfig = GAME_MODES[room.gameModeId];
    if (!gameModeConfig?.features.powersEnabled) {
      return { basePoints, powerPoints: 0 };
    }

    const ownStrategy = this.strategies.get(player.avatarId);
    if (ownStrategy && ownStrategy.calculatePointsModifier) {
      const modifier = ownStrategy.calculatePointsModifier(
        room,
        player,
        basePoints,
        timeTakenMs,
        isCorrect,
        maxPoints,
      );
      if (modifier) {
        powerPoints += modifier.powerPoints;
        if (modifier.message) messages.push(modifier.message);
      }
    }

    // Dragon rival affliction (applies to non-dragon players with scorched_earth_active)
    if (
      player.avatarId !== 'dragon' &&
      player.activeEffects.includes('scorched_earth_active')
    ) {
      const dragonStrategy = this.strategies.get('dragon');
      const dragonMod = dragonStrategy?.calculatePointsModifier?.(
        room,
        player,
        basePoints,
        timeTakenMs,
        isCorrect,
        maxPoints,
      );
      if (dragonMod) {
        powerPoints += dragonMod.powerPoints;
        if (dragonMod.message) messages.push(dragonMod.message);
      }
    }

    // Fox: steal configurable ratio from target (If Fox answers AFTER Target)
    const stealRatio =
      room.balanceSnapshot?.powers?.fox?.params?.stealRatio ?? 0.5;
    const thiefEffect = player.activeEffects.find((e) =>
      e.startsWith('thief_active_on_'),
    );
    if (thiefEffect && isCorrect) {
      const targetId = thiefEffect.replace('thief_active_on_', '');
      if (targetId) {
        const target = room.players.get(targetId);
        if (
          target &&
          target.lastRoundScore !== undefined &&
          target.lastRoundScore > 0
        ) {
          const stolen = Math.floor(target.lastRoundScore * stealRatio);
          powerPoints += stolen;
          messages.push(`Robó a ${target.name}`);
          target.lastRoundPowerPoints =
            (target.lastRoundPowerPoints || 0) - stolen;
          target.lastRoundPowerMessage = target.lastRoundPowerMessage
            ? `${target.lastRoundPowerMessage} | Robado por ${player.name}`
            : `Robado por ${player.name}`;
          target.score -= stolen;
        }
      }
    }

    // Reverse Fox: Target answers AFTER Fox
    for (const thief of room.players.values()) {
      if (thief.activeEffects.includes(`thief_active_on_${player.deviceId}`)) {
        if (thief.answered && thief.lastRoundIsCorrect) {
          const stolen = Math.floor(basePoints * stealRatio);
          thief.lastRoundPowerPoints =
            (thief.lastRoundPowerPoints || 0) + stolen;
          thief.lastRoundPowerMessage = thief.lastRoundPowerMessage
            ? `${thief.lastRoundPowerMessage} | Robado por ${player.name}`
            : `Robado por ${player.name}`;
          thief.score += stolen;

          powerPoints -= stolen;
          messages.push(`Robado por ${thief.name}`);
        }
      }
    }

    return {
      basePoints,
      powerPoints,
      message: messages.length > 0 ? messages.join(' | ') : undefined,
    };
  }
}
