import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CATEGORY_REPOSITORY } from '@/quiz/domain/ports/out/category.repository';
import { CategoryModel } from '@/quiz/domain/models/category.model';

describe('CategoryService - RF-04 (Gestión de Categorías)', () => {
  let service: CategoryService;
  let categoryRepositoryMock: {
    findAll: jest.Mock;
    create: jest.Mock;
    upsert: jest.Mock;
  };

  beforeEach(async () => {
    categoryRepositoryMock = {
      findAll: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CategoryService,
        { provide: CATEGORY_REPOSITORY, useValue: categoryRepositoryMock },
      ],
    }).compile();

    service = module.get<CategoryService>(CategoryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('debe crear una categoría correctamente y generar el ID automáticamente a partir del nombre', async () => {
    categoryRepositoryMock.findAll.mockResolvedValue([]);
    categoryRepositoryMock.create.mockImplementation((category: CategoryModel) =>
      Promise.resolve(category),
    );

    const result = await service.createCategory({
      name: 'Ciencia Ficción',
      description: 'Preguntas sobre sci-fi y espacio',
    });

    expect(categoryRepositoryMock.findAll).toHaveBeenCalledWith(false);
    expect(categoryRepositoryMock.create).toHaveBeenCalledWith(
      new CategoryModel(
        'CIENCIA_FICCIÓN',
        'Ciencia Ficción',
        'Preguntas sobre sci-fi y espacio',
      ),
    );
    expect(result).toEqual(
      new CategoryModel(
        'CIENCIA_FICCIÓN',
        'Ciencia Ficción',
        'Preguntas sobre sci-fi y espacio',
      ),
    );
  });

  it('debe lanzar ConflictException si ya existe una categoría con el mismo nombre o ID', async () => {
    categoryRepositoryMock.findAll.mockResolvedValue([
      new CategoryModel('HISTORIA', 'Historia', 'Historia universal'),
    ]);

    await expect(
      service.createCategory({
        name: 'historia',
        description: 'Nueva descripción',
      }),
    ).rejects.toThrow(ConflictException);

    expect(categoryRepositoryMock.create).not.toHaveBeenCalled();
  });

  it('debe retornar la lista completa de categorías disponibles', async () => {
    const mockCategories = [
      new CategoryModel('CIENCIA', 'Ciencia', 'General'),
      new CategoryModel('ARTE', 'Arte', 'Cultura'),
    ];
    categoryRepositoryMock.findAll.mockResolvedValue(mockCategories);

    const categories = await service.getCategories(false);

    expect(categories).toEqual(mockCategories);
    expect(categoryRepositoryMock.findAll).toHaveBeenCalledWith(false);
  });

  it('debe filtrar categorías que tienen preguntas cuando hasQuestions es true', async () => {
    const mockCategories = [
      new CategoryModel('CIENCIA', 'Ciencia', 'General'),
    ];
    categoryRepositoryMock.findAll.mockResolvedValue(mockCategories);

    const categories = await service.getCategories(true);

    expect(categories).toEqual(mockCategories);
    expect(categoryRepositoryMock.findAll).toHaveBeenCalledWith(true);
  });
});
