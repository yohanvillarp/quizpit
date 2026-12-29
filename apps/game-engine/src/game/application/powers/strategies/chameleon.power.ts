import { BadRequestException } from '@nestjs/common';
import { WS_SERVER_EVENTS } from '@quizpit/contracts';
import type { IPowerStrategy } from '@/game/domain/powers/power.strategy';
import type { RoomState, Player } from '@/game/application/services/game.service';
import type {
  PowerResult,
  PowerActivationPayload,
} from '@/game/application/services/power.service';

export class ChameleonPowerStrategy implements IPowerStrategy {
  readonly avatarId = 'chameleon';

  constructor(
    private strategyResolver: (avatarId: string) => IPowerStrategy | undefined,
  ) {}

  activate(
    room: RoomState,
    sourcePlayer: Player,
    targetPlayer?: Player,
    payload?: PowerActivationPayload,
  ): PowerResult {
    // Fase 2: Si ya tiene un poder copiado, lo usa
    if (sourcePlayer.copiedAvatarId) {
      const targetStrategy = this.strategyResolver(sourcePlayer.copiedAvatarId);
      if (!targetStrategy) {
        throw new BadRequestException('El poder copiado ya no es válido');
      }

      const copiedAvatarId = sourcePlayer.copiedAvatarId;
      const result = targetStrategy.activate(
        room,
        sourcePlayer,
        targetPlayer,
        payload,
      );

      // Limpiamos copiedAvatarId para evitar re-uso, pero retenemos el efecto activo
      // durante la ronda actual para que calculatePointsModifier delegue correctamente.
      sourcePlayer.copiedAvatarId = undefined;
      sourcePlayer.activeEffects = sourcePlayer.activeEffects.filter(
        (e) => !e.startsWith('chameleon_copied_'),
      );
      sourcePlayer.activeEffects.push(`chameleon_active_copy_${copiedAvatarId}`);

      result.message = `¡Poder mimetizado activado! ${result.message || ''}`;
      result.usedAvatarId = copiedAvatarId;
      return result;
    }

    // Fase 1: Copiar poder
    if (!targetPlayer) {
      throw new BadRequestException(
        'El Camaleón requiere un objetivo para copiar su poder',
      );
    }

    if (targetPlayer.avatarId === 'chameleon') {
      throw new BadRequestException('No puedes copiar a otro Camaleón');
    }

    const targetStrategy = this.strategyResolver(targetPlayer.avatarId);

    if (!targetStrategy) {
      throw new BadRequestException('El objetivo no tiene un poder copiable');
    }

    sourcePlayer.copiedAvatarId = targetPlayer.avatarId;
    sourcePlayer.activeEffects.push(`chameleon_copied_${targetPlayer.avatarId}`);

    return {
      success: true,
      message: `¡Poder copiado! Ahora tienes la habilidad de ${targetPlayer.name}.`,
      suppressDefaultAnimation: true,
      broadcastEvents: [
        {
          event: WS_SERVER_EVENTS.POWER_ACTIVATED,
          data: {
            sourceId: sourcePlayer.deviceId,
            avatarId: 'chameleon',
            targetId: targetPlayer.deviceId,
            phase: 'clone',
          },
        },
      ],
    };
  }

  calculatePointsModifier(
    room: RoomState,
    player: Player,
    basePoints: number,
    timeTakenMs: number,
    isCorrect: boolean,
    maxPoints: number,
  ) {
    const activeCopyEffect = player.activeEffects.find((e) =>
      e.startsWith('chameleon_active_copy_'),
    );
    const delegatedAvatarId =
      activeCopyEffect?.replace('chameleon_active_copy_', '') ||
      player.copiedAvatarId;

    if (delegatedAvatarId) {
      const targetStrategy = this.strategyResolver(delegatedAvatarId);

      if (targetStrategy && targetStrategy.calculatePointsModifier) {
        return targetStrategy.calculatePointsModifier(
          room,
          player,
          basePoints,
          timeTakenMs,
          isCorrect,
          maxPoints,
        );
      }
    }

    return { powerPoints: 0 };
  }
}
