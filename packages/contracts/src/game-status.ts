export type GameStatus =
  | 'LOBBY'
  | 'PREPARING'
  | 'QUESTION'
  | 'RANKING'
  | 'FINISHED';

export type RoomVisibility = 'PUBLIC' | 'PRIVATE';

export type PowerStatus = 'AVAILABLE' | 'USED';

export type PowerType = 'OFFENSIVE' | 'DEFENSIVE' | 'TACTICAL' | 'SPECIAL';
