import { Test, TestingModule } from '@nestjs/testing';
import { GetAvatarsService } from './get-avatars.service';
import { AVATAR_REPOSITORY } from '@/avatar/domain/ports/out/avatar.repository';
import { AvatarModel } from '@/avatar/domain/models/avatar.model';

describe('GetAvatarsService', () => {
  let service: GetAvatarsService;
  let avatarRepositoryMock: { findAll: jest.Mock };

  beforeEach(async () => {
    avatarRepositoryMock = {
      findAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAvatarsService,
        { provide: AVATAR_REPOSITORY, useValue: avatarRepositoryMock },
      ],
    }).compile();

    service = module.get<GetAvatarsService>(GetAvatarsService);
  });

  it('debe retornar todos los avatares desde el repositorio', async () => {
    const avatars = [
      new AvatarModel(
        'fox',
        'Zorro',
        'Astuto',
        'Ladrón',
        'Copia respuesta',
        'THIEF',
        'TACTICAL',
        false,
        true,
      ),
    ];
    avatarRepositoryMock.findAll.mockResolvedValue(avatars);

    const result = await service.execute();

    expect(avatarRepositoryMock.findAll).toHaveBeenCalledTimes(1);
    expect(result).toEqual(avatars);
  });
});
