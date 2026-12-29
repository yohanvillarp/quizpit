import {
  WS_SERVER_EVENTS,
  type CategoryUpdatedPayload,
  type GameFinishedPayload,
  type GameStartedPayload,
  type QuestionStartedPayload,
  type RoomResetPayload,
  type ShowRankingPayload,
} from '@quizpit/contracts';
import { socketClient } from '@/shared/api/ws/socket.client';
import { useAlertStore } from '@/shared/store/useAlertStore';
import type { GameState, Player } from './useGameStore';

type StoreSet = (
  partial: Partial<GameState> | ((state: GameState) => Partial<GameState>),
) => void;
type StoreGet = () => GameState;

export function bindGameSocketListeners(set: StoreSet, get: StoreGet): void {
  const handleConnect = () => {
    set({ isConnected: true });
    const state = get();
    if (!state.roomId) return;

    const deviceId = localStorage.getItem('quizsync_device_id');
    const name = localStorage.getItem(`quizsync_player_name_${state.roomId}`);
    if (deviceId && name) {
      const me = state.players.find((p) => p.deviceId === deviceId);
      const avatarId = me?.avatarId || 'fox';
      state.joinRoom(state.roomId, name, avatarId, deviceId);
    }
  };

  socketClient.on('connect', handleConnect);
  if (socketClient.connected) {
    handleConnect();
  }

  socketClient.on('disconnect', () => set({ isConnected: false }));

  socketClient.on(
    WS_SERVER_EVENTS.PONG_TIME,
    (data: { clientTime: number; serverTime: number }) => {
      const roundTrip = Date.now() - data.clientTime;
      const offset = data.serverTime - data.clientTime - roundTrip / 2;
      set({ serverTimeOffset: offset });
    },
  );

  const handleForcedExit = () => {
    get().leaveRoom();
    get().clearGameState();
  };
  socketClient.on(WS_SERVER_EVENTS.YOU_WERE_KICKED, handleForcedExit);
  socketClient.on(WS_SERVER_EVENTS.YOU_WERE_BANNED, handleForcedExit);

  const updatePlayersState = (data: { players: Player[] }) => {
    const state = get();
    let newPlayers = data.players;

    if (state.gameStatus === 'FINISHED') {
      const currentPlayers = [...state.players];
      const incomingMap = new Map(data.players.map((p) => [p.deviceId, p]));

      newPlayers = currentPlayers.map((p) => incomingMap.get(p.deviceId) ?? p);
      data.players.forEach((p) => {
        if (!currentPlayers.find((cp) => cp.deviceId === p.deviceId)) {
          newPlayers.push(p);
        }
      });
    }

    const deviceId = localStorage.getItem('quizsync_device_id') || '';
    const myPlayer = newPlayers.find((p) => p.deviceId === deviceId);
    set({ players: newPlayers, isHost: myPlayer?.isHost || false });
  };

  socketClient.on(WS_SERVER_EVENTS.PLAYER_JOINED, updatePlayersState);
  socketClient.on(WS_SERVER_EVENTS.PLAYER_LEFT, updatePlayersState);
  socketClient.on(WS_SERVER_EVENTS.PLAYER_UPDATED, updatePlayersState);

  socketClient.on(
    WS_SERVER_EVENTS.GAME_STARTED,
    (data: GameStartedPayload) =>
      set((state) => ({
        gameStatus: data.status,
        endTime: data.endTime,
        currentQuestion: null,
        currentQuestionIndex:
          data.currentQuestionIndex !== undefined
            ? data.currentQuestionIndex
            : state.gameStatus === 'LOBBY' || state.gameStatus === 'FINISHED'
              ? 0
              : state.currentQuestionIndex + 1,
        ...(data.players ? { players: data.players as Player[] } : {}),
      })),
  );

  socketClient.on(
    WS_SERVER_EVENTS.QUESTION_STARTED,
    (data: QuestionStartedPayload) =>
      set((state) => ({
        gameStatus: data.status,
        gameModeId: data.gameModeId,
        currentQuestion: data.question,
        endTime: data.endTime,
        removedOptionIds: [],
        thiefSuggestedAnswerId: null,
        burnedOptionIds: [],
        isBlind: false,
        shuffledOptionIndices: null,
        players: state.players.map((p) => ({ ...p, answered: false })),
      })),
  );

  socketClient.on(WS_SERVER_EVENTS.SHOW_RANKING, (data: ShowRankingPayload) =>
    set({
      gameStatus: data.status,
      endTime: data.endTime,
      players: data.players as Player[],
    }),
  );

  socketClient.on(
    WS_SERVER_EVENTS.POWER_ACTIVATED,
    (data: { sourceId: string; avatarId: string; targetId?: string }) => {
      const ts = Date.now();
      set((state) => ({
        powerAnimations: [...state.powerAnimations, { ...data, timestamp: ts }],
      }));
      setTimeout(() => {
        set((state) => ({
          powerAnimations: state.powerAnimations.filter(
            (p) => p.timestamp !== ts,
          ),
        }));
      }, 4000);
    },
  );

  socketClient.on(
    WS_SERVER_EVENTS.POWER_FIFTY_FIFTY,
    (data: { removedOptionIds: string[] }) => {
      set({ removedOptionIds: data.removedOptionIds });
    },
  );

  socketClient.on(
    WS_SERVER_EVENTS.THIEF_TARGET_ANSWERED,
    (data: { answerId: string }) => {
      set({ thiefSuggestedAnswerId: data.answerId });
    },
  );

  socketClient.on(
    WS_SERVER_EVENTS.POWER_SCORCHED_EARTH,
    (data: { burnedOptionId: string }) => {
      set((state) => ({
        burnedOptionIds: [...state.burnedOptionIds, data.burnedOptionId],
      }));
    },
  );

  socketClient.on(WS_SERVER_EVENTS.POWER_BLINDNESS, (data: { durationMs: number }) => {
    set({ isBlind: true });
    setTimeout(() => {
      set({ isBlind: false });
    }, data.durationMs || 4000);
  });

  socketClient.on(WS_SERVER_EVENTS.POWER_ILLUSION_SHUFFLE, () => {
    set((state) => {
      const numOptions = state.currentQuestion?.options?.length || 4;
      const arr = Array.from({ length: numOptions }, (_, i) => i);
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return { shuffledOptionIndices: arr };
    });
  });

  socketClient.on(WS_SERVER_EVENTS.TIME_UPDATE, (data: { endTime: number }) => {
    set({ endTime: data.endTime });
  });

  socketClient.on(
    WS_SERVER_EVENTS.PLAYER_ANSWERED,
    (data: { deviceId: string; isCorrect?: boolean; points?: number }) => {
      set((state) => ({
        players: state.players.map((p) =>
          p.deviceId === data.deviceId
            ? {
                ...p,
                answered: true,
                ...(data.isCorrect !== undefined
                  ? { lastRoundIsCorrect: data.isCorrect }
                  : {}),
                ...(data.points !== undefined
                  ? { lastRoundScore: data.points }
                  : {}),
              }
            : p,
        ),
      }));
    },
  );

  socketClient.on(WS_SERVER_EVENTS.POWER_RECHARGED, () => {
    set({ powerJustRecharged: true });
  });

  socketClient.on(WS_SERVER_EVENTS.POWER_SILENCED, () => {
    set((state) => {
      const myDeviceId = localStorage.getItem('quizsync_device_id') || '';
      return {
        players: state.players.map((p) =>
          p.deviceId === myDeviceId
            ? {
                ...p,
                activeEffects: [
                  ...(p.activeEffects || []),
                  'silenced_by_gallo_2',
                ],
              }
            : p,
        ),
      };
    });
  });

  socketClient.on(WS_SERVER_EVENTS.POWER_RESTORED, () => {
    set((state) => {
      const myDeviceId = localStorage.getItem('quizsync_device_id') || '';
      return {
        players: state.players.map((p) =>
          p.deviceId === myDeviceId ? { ...p, powerStatus: 'AVAILABLE' } : p,
        ),
      };
    });
  });

  socketClient.on(WS_SERVER_EVENTS.ROOM_STATE, (data: { room?: any; players?: any; gameModeId?: any }) => {
    const roomObj = data.room ?? data;
    const playersArray = Array.isArray(roomObj.players)
      ? roomObj.players
      : Object.values(roomObj.players || {});
    if (playersArray.length > 0) {
      set({
        players: playersArray as Player[],
        gameModeId: roomObj.gameModeId || 'NORMAL',
      });
    }
  });

  socketClient.on(WS_SERVER_EVENTS.GAME_FINISHED, (data: GameFinishedPayload) =>
    set({
      gameStatus: data.status,
      players: data.players as Player[],
      endTime: null,
      currentQuestion: null,
      categoryName: data.categoryName || get().categoryName,
      thiefSuggestedAnswerId: null,
    }),
  );

  socketClient.on(
    WS_SERVER_EVENTS.ROOM_RESET_TO_LOBBY,
    (data: RoomResetPayload) => {
      const currentRoom = get().roomId;
      if (currentRoom) {
        sessionStorage.removeItem(`podium_played_${currentRoom}`);
      }
      set({
        gameStatus: data.status,
        players: data.players as Player[],
        endTime: null,
        currentQuestion: null,
        thiefSuggestedAnswerId: null,
        powerAnimations: [],
        powerJustRecharged: false,
      });
    },
  );

  socketClient.on(
    WS_SERVER_EVENTS.ROOM_DESTROYED,
    (data?: { message?: string }) => {
      if (data?.message) {
        useAlertStore.getState().showAlert(data.message, 'Sala Destruida');
      }
      set({
        roomId: null,
        gameStatus: 'LOBBY',
        gameModeId: 'NORMAL',
        players: [],
        currentQuestion: null,
        endTime: null,
        isConnected: true,
      });
    },
  );

  socketClient.on(
    WS_SERVER_EVENTS.CATEGORY_UPDATED,
    (data: CategoryUpdatedPayload) => set({ categoryName: data.categoryName }),
  );
}
