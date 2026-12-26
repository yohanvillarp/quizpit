import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  WS_CLIENT_EVENTS,
  type ClientOption,
  type ClientQuestion,
  type GameStatus,
  type PowerStatus,
} from '@quizpit/contracts';
import { socketClient } from '@/shared/api/ws/socket.client';
import type { GameModeId } from './game-mode.types';
import { bindGameSocketListeners } from './gameSocketBridge';

export interface Player {
  socketId: string;
  name: string;
  avatarId: string;
  deviceId: string;
  isHost: boolean;
  connected?: boolean;
  score: number;
  answered?: boolean;
  emotesMuted?: boolean;
  powerStatus?: PowerStatus;
  copiedAvatarId?: string;
  activeEffects?: string[];
  lastRoundScore?: number;
  lastRoundIsCorrect?: boolean;
  lastRoundPowerPoints?: number;
  lastRoundPowerMessage?: string;
}

export type Option = ClientOption;
export type Question = ClientQuestion;

export interface GameState {
  roomId: string | null;
  players: Player[];
  isHost: boolean;
  isConnected: boolean;
  powerJustRecharged: boolean;

  gameStatus: GameStatus;
  gameModeId: GameModeId;
  currentQuestion: Question | null;
  currentQuestionIndex: number;
  endTime: number | null;
  categoryName: string;
  quizDescription?: string;
  removedOptionIds: string[];
  powerAnimations: {
    sourceId: string;
    avatarId: string;
    targetId?: string;
    timestamp: number;
  }[];
  thiefSuggestedAnswerId: string | null;
  serverTimeOffset: number;
  burnedOptionIds: string[];
  isBlind: boolean;
  shuffledOptionIndices: number[] | null;

  connect: (url?: string) => void;
  disconnect: () => void;
  joinRoom: (
    roomId: string,
    name: string,
    avatarId: string,
    deviceId: string,
  ) => Promise<{ status: string; isHost?: boolean; message?: string }>;
  checkRoom: (
    roomId: string,
    deviceId?: string,
  ) => Promise<{ exists: boolean; isBanned: boolean }>;
  banPlayer: (targetId: string) => void;
  startGame: () => void;
  leaveRoom: () => void;
  submitAnswer: (
    answerId: string,
  ) => Promise<{ status: string; points?: number; isCorrect?: boolean }>;
  kickPlayer: (targetId: string) => void;
  transferHost: (targetId: string) => void;
  changeAvatar: (avatarId: string) => void;
  toggleMuteEmotes: (targetId: string) => void;
  emitEmote: (targetId: string, payload: string) => void;
  clearPowerJustRecharged: () => void;
  emitPoke: (targetId: string) => void;
  returnToLobby: () => Promise<void>;
  updateCategory: (categoryId: string) => Promise<void>;
  destroyRoom: () => void;
  clearGameState: () => void;

  setPlayers: (players: Player[]) => void;
  setConnected: (status: boolean) => void;
}

const getDeviceId = () => localStorage.getItem('quizsync_device_id') || '';

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => {
      bindGameSocketListeners(set, get);

      return {
        roomId: null,
        players: [],
        isHost: false,
        isConnected: false,
        gameStatus: 'LOBBY',
        gameModeId: 'NORMAL',
        currentQuestion: null,
        currentQuestionIndex: 0,
        endTime: null,
        categoryName: 'Cultura General',
        removedOptionIds: [],
        powerAnimations: [],
        powerJustRecharged: false,
        thiefSuggestedAnswerId: null,
        serverTimeOffset: 0,
        burnedOptionIds: [],
        isBlind: false,
        shuffledOptionIndices: null,

        connect: (url) => {
          socketClient.connect(url);
          setTimeout(
            () =>
              socketClient.emit(WS_CLIENT_EVENTS.PING_TIME, {
                clientTime: Date.now(),
              }),
            500,
          );
        },

        disconnect: () => {
          socketClient.disconnect();
        },

        joinRoom: (roomId, name, avatarId, deviceId) =>
          new Promise((resolve) => {
            socketClient.emit(
              WS_CLIENT_EVENTS.JOIN_ROOM,
              { roomId, name, avatarId, deviceId },
              (response: any) => {
                if (response.status === 'success') {
                  set({
                    roomId,
                    isHost: response.isHost,
                    categoryName: response.categoryName,
                    quizDescription: response.quizDescription,
                    gameModeId: response.gameModeId || 'NORMAL',
                    gameStatus: response.gameStatus || get().gameStatus,
                    currentQuestionIndex: response.currentQuestionIndex || 0,
                    endTime: response.endTime || null,
                    currentQuestion: response.currentQuestion || null,
                    thiefSuggestedAnswerId: null,
                  });
                }
                resolve(response);
              },
            );
          }),

        checkRoom: (roomId, deviceId) =>
          new Promise((resolve) => {
            socketClient.emit(
              WS_CLIENT_EVENTS.CHECK_ROOM,
              { roomId, deviceId },
              (response: any) => resolve(response),
            );
          }),

        startGame: () => {
          const { roomId, isHost } = get();
          if (!roomId || !isHost) return;
          socketClient.emit(WS_CLIENT_EVENTS.START_GAME, {
            roomId,
            hostId: getDeviceId(),
          });
        },

        leaveRoom: () => {
          const { roomId } = get();
          if (!roomId) return;
          socketClient.emit(WS_CLIENT_EVENTS.LEAVE_ROOM, {
            roomId,
            deviceId: getDeviceId(),
          });
        },

        submitAnswer: (answerId) =>
          new Promise((resolve) => {
            const { roomId } = get();
            if (!roomId) return resolve({ status: 'error' });

            socketClient.emit(
              WS_CLIENT_EVENTS.SUBMIT_ANSWER,
              { roomId, deviceId: getDeviceId(), answerId },
              (response: any) => resolve(response),
            );
          }),

        banPlayer: (targetId) => {
          const { roomId, isHost } = get();
          if (!roomId || !isHost) return;
          socketClient.emit(WS_CLIENT_EVENTS.BAN_PLAYER, {
            roomId,
            hostId: getDeviceId(),
            targetId,
          });
        },

        kickPlayer: (targetId) => {
          const { roomId, isHost } = get();
          if (!roomId || !isHost) return;
          socketClient.emit(WS_CLIENT_EVENTS.KICK_PLAYER, {
            roomId,
            hostId: getDeviceId(),
            targetId,
          });
        },

        transferHost: (targetId) => {
          const { roomId, isHost } = get();
          if (!roomId || !isHost) return;
          socketClient.emit(WS_CLIENT_EVENTS.TRANSFER_HOST, {
            roomId,
            currentHostId: getDeviceId(),
            targetId,
          });
        },

        changeAvatar: (avatarId) => {
          const { roomId } = get();
          if (!roomId) return;
          socketClient.emit(WS_CLIENT_EVENTS.CHANGE_AVATAR, {
            roomId,
            deviceId: getDeviceId(),
            avatarId,
          });
        },

        toggleMuteEmotes: (targetId) => {
          const { roomId, isHost } = get();
          if (!roomId || !isHost) return;
          socketClient.emit(WS_CLIENT_EVENTS.TOGGLE_EMOTES, {
            roomId,
            hostId: getDeviceId(),
            targetId,
          });
        },

        emitEmote: (targetId, payload) => {
          const { roomId } = get();
          socketClient.emit(WS_CLIENT_EVENTS.PLAYER_ACTION, {
            roomId,
            actionType: 'emote',
            senderId: getDeviceId(),
            targetId,
            payload,
          });
        },

        clearPowerJustRecharged: () => set({ powerJustRecharged: false }),

        emitPoke: (targetId) => {
          const { roomId } = get();
          if (!roomId) return;
          socketClient.emit(WS_CLIENT_EVENTS.PLAYER_ACTION, {
            roomId,
            actionType: 'poke',
            senderId: getDeviceId(),
            targetId,
          });
        },

        returnToLobby: () =>
          new Promise((resolve, reject) => {
            const { roomId } = get();
            const hostId = getDeviceId();
            if (!roomId || !hostId) {
              reject('No hay sala o no eres host');
              return;
            }
            socketClient.emit(
              WS_CLIENT_EVENTS.RETURN_TO_LOBBY,
              { roomId, hostId },
              (response: any) => {
                if (response?.status === 'success') resolve();
                else reject(response?.message || 'Error al volver al lobby');
              },
            );
          }),

        updateCategory: (categoryId) =>
          new Promise((resolve, reject) => {
            const { roomId } = get();
            const hostId = getDeviceId();
            if (!roomId || !hostId) {
              reject('No hay sala o no eres host');
              return;
            }
            socketClient.emit(
              WS_CLIENT_EVENTS.UPDATE_CATEGORY,
              { roomId, hostId, categoryId },
              (response: any) => {
                if (response?.status === 'success') resolve();
                else reject('Error al actualizar categoría');
              },
            );
          }),

        destroyRoom: () => {
          const { roomId } = get();
          if (!roomId) return;
          socketClient.emit(WS_CLIENT_EVENTS.DESTROY_ROOM, {
            roomId,
            hostId: getDeviceId(),
          });
        },

        clearGameState: () =>
          set({
            roomId: null,
            players: [],
            isHost: false,
            gameStatus: 'LOBBY',
            gameModeId: 'NORMAL',
            currentQuestion: null,
            currentQuestionIndex: 0,
            endTime: null,
            categoryName: '',
            thiefSuggestedAnswerId: null,
          }),

        setPlayers: (players) => set({ players }),
        setConnected: (status) => set({ isConnected: status }),
      };
    },
    {
      name: 'quizsync-game-store',
      partialize: (state) => ({
        roomId: state.roomId,
        players: state.players,
        isHost: state.isHost,
        gameStatus: state.gameStatus,
        gameModeId: state.gameModeId,
        categoryName: state.categoryName,
      }),
    },
  ),
);
