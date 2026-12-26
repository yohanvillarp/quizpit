import { Test, TestingModule } from '@nestjs/testing';
import { GameService, RoomAlreadyExistsException } from './game.service';
import { RoomManagerService } from './room-manager.service';
import { MatchFlowService } from './match-flow.service';
import { PowerService } from './power.service';

describe('GameService - RF-05 (Salas y Ciclo de Vida)', () => {
  let service: GameService;
  let powerServiceMock: jest.Mocked<PowerService>;

  beforeEach(async () => {
    jest.useFakeTimers();

    powerServiceMock = {
      activatePower: jest.fn(),
      calculatePointsModifier: jest.fn(),
      applyStartQuestionEffects: jest.fn(),
      applyEndQuestionEffects: jest.fn(),
      clearEffects: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoomManagerService,
        MatchFlowService,
        GameService,
        { provide: PowerService, useValue: powerServiceMock },
      ],
    }).compile();

    service = module.get<GameService>(GameService);
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  describe('createRoom (RF-05)', () => {
    const mockQuestions = [
      {
        id: 'q1',
        text: '¿Cuál es la capital de Francia?',
        timeLimit: 30,
        options: [
          { id: 'opt1', text: 'París', isCorrect: true },
          { id: 'opt2', text: 'Madrid', isCorrect: false },
        ],
      },
    ];

    it('debe crear una sala correctamente y retornar un PIN alfanumérico de 6 caracteres', () => {
      const roomId = service.createRoom(
        'quiz-123',
        'Quiz de Prueba',
        'Descripción del quiz',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
      );

      expect(roomId).toBeDefined();
      expect(typeof roomId).toBe('string');
      expect(roomId).toHaveLength(6);
      expect(roomId).toMatch(/^[A-Z0-9]{6}$/);

      const room = service.getRoom(roomId);
      expect(room.quizId).toBe('quiz-123');
      expect(room.status).toBe('LOBBY');
      expect(room.isQuizReady).toBe(true);
    });

    it('debe lanzar RoomAlreadyExistsException si el host ya tiene una sala activa y force es false', () => {
      service.createRoom(
        'quiz-123',
        'Quiz 1',
        'Desc 1',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
      );

      expect(() => {
        service.createRoom(
          'quiz-456',
          'Quiz 2',
          'Desc 2',
          'General',
          'PUBLIC',
          'NORMAL',
          'host-1',
          mockQuestions,
          false,
        );
      }).toThrow(RoomAlreadyExistsException);
    });

    it('debe permitir sobreescribir la sala existente si force es true', () => {
      const firstRoomId = service.createRoom(
        'quiz-123',
        'Quiz 1',
        'Desc 1',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
      );

      const secondRoomId = service.createRoom(
        'quiz-456',
        'Quiz 2',
        'Desc 2',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
        true,
      );

      expect(secondRoomId).toBeDefined();
      expect(firstRoomId).not.toBe(secondRoomId);
      expect(() => service.getRoom(firstRoomId)).toThrow();
      expect(service.getRoom(secondRoomId)).toBeDefined();
    });

    it('debe asignar maxPlayers por defecto (20) si no se especifica', () => {
      const roomId = service.createRoom(
        'quiz-123',
        'Quiz 1',
        'Desc 1',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
      );

      expect(service.getRoom(roomId).maxPlayers).toBe(20);
    });

    it('debe asignar el valor de maxPlayers proporcionado', () => {
      const roomId = service.createRoom(
        'quiz-123',
        'Quiz 1',
        'Desc 1',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
        false,
        50,
      );

      expect(service.getRoom(roomId).maxPlayers).toBe(50);
    });

    it('debe actualizar activeHosts correctamente al transferir el rol de host', () => {
      const roomId = service.createRoom(
        'quiz-123',
        'Quiz 1',
        'Desc 1',
        'General',
        'PUBLIC',
        'NORMAL',
        'host-1',
        mockQuestions,
      );

      service.addPlayerToRoom(roomId, 'sock-1', 'Host', 'fox', 'host-1');
      service.addPlayerToRoom(roomId, 'sock-2', 'Guest', 'owl', 'guest-2');

      const updated = service.transferHost(roomId, 'host-1', 'guest-2');

      expect(updated?.hostId).toBe('guest-2');
      expect(service.getActiveRoomForHost('host-1')).toBeNull();
      expect(service.getActiveRoomForHost('guest-2')?.roomId).toBe(roomId);
    });
  });
});
