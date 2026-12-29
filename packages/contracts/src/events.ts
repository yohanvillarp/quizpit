import type { GameModeId } from './game-mode';
import type { PlayerDto } from './player';
import type { ClientQuestion } from './quiz';

export const WS_CLIENT_EVENTS = {
  PING_TIME: 'ping_time',
  JOIN_ROOM: 'join_room',
  CHECK_ROOM: 'check_room',
  START_GAME: 'start_game',
  SUBMIT_ANSWER: 'submit_answer',
  LEAVE_ROOM: 'leave_room',
  KICK_PLAYER: 'kick_player',
  BAN_PLAYER: 'ban_player',
  TRANSFER_HOST: 'transfer_host',
  CHANGE_AVATAR: 'change_avatar',
  TOGGLE_EMOTES: 'toggle_emotes',
  PLAYER_ACTION: 'player_action',
  USE_POWER: 'use_power',
  RETURN_TO_LOBBY: 'return_to_lobby',
  UPDATE_CATEGORY: 'update_category',
  DESTROY_ROOM: 'destroy_room',
} as const;

export const WS_SERVER_EVENTS = {
  PONG_TIME: 'pong_time',
  PLAYER_JOINED: 'player_joined',
  PLAYER_UPDATED: 'player_updated',
  PLAYER_LEFT: 'player_left',
  PLAYER_ANSWERED: 'player_answered',
  PLAYER_ACTION_RECEIVED: 'player_action_received',
  GAME_STARTED: 'game_started',
  QUESTION_STARTED: 'question_started',
  TIME_UPDATE: 'time_update',
  SHOW_RANKING: 'show_ranking',
  GAME_FINISHED: 'game_finished',
  ROOM_RESET_TO_LOBBY: 'room_reset_to_lobby',
  ROOM_DESTROYED: 'room_destroyed',
  ROOM_STATE: 'room_state',
  QUIZ_READY: 'quiz_ready',
  CATEGORY_UPDATED: 'category_updated',
  POWER_RECHARGED: 'power_recharged',
  POWER_ACTIVATED: 'power_activated',
  POWER_BLINDNESS: 'power_blindness',
  POWER_SCORCHED_EARTH: 'power_scorched_earth',
  POWER_RESTORED: 'power_restored',
  POWER_SILENCED: 'power_silenced',
  POWER_FIFTY_FIFTY: 'power_fifty_fifty',
  POWER_ILLUSION_SHUFFLE: 'power_illusion_shuffle',
  THIEF_TARGET_ANSWERED: 'thief_target_answered',
  YOU_WERE_KICKED: 'you_were_kicked',
  YOU_WERE_BANNED: 'you_were_banned',
  ERROR: 'error',
} as const;

export interface GameStartedPayload {
  status: 'PREPARING';
  endTime: number;
  currentQuestionIndex?: number;
  players?: PlayerDto[];
}

export interface QuestionStartedPayload {
  status: 'QUESTION';
  gameModeId: GameModeId;
  question: ClientQuestion;
  endTime: number;
}

export interface ShowRankingPayload {
  status: 'RANKING';
  endTime: number;
  players: PlayerDto[];
}

export interface GameFinishedPayload {
  status: 'FINISHED';
  players: PlayerDto[];
  categoryName?: string;
}

export interface RoomResetPayload {
  status: 'LOBBY';
  players: PlayerDto[];
}

export interface CategoryUpdatedPayload {
  categoryName: string;
}

export interface RoomDestroyedPayload {
  roomId?: string;
  message: string;
}
