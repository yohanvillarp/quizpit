import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { CategoryModel } from '@/quiz/domain/models/category.model';
import {
  CATEGORY_REPOSITORY,
  type ICategoryRepository,
} from '@/quiz/domain/ports/out/category.repository';

export interface CreateCategoryCommand {
  id?: string;
  name: string;
  description?: string;
}

@Injectable()
export class CategoryService {
  constructor(
    @Inject(CATEGORY_REPOSITORY)
    private readonly categoryRepository: ICategoryRepository,
  ) {}

  async getCategories(hasQuestions = false): Promise<CategoryModel[]> {
    return this.categoryRepository.findAll(hasQuestions);
  }

  async createCategory(command: CreateCategoryCommand): Promise<CategoryModel> {
    const id = command.id || command.name.toUpperCase().replace(/\s+/g, '_');
    const allCategories = await this.categoryRepository.findAll(false);
    const existing = allCategories.find(
      (c) => c.id === id || c.name.toLowerCase() === command.name.toLowerCase(),
    );

    if (existing) {
      throw new ConflictException('Ya existe una categoría con este nombre.');
    }

    return this.categoryRepository.create(
      new CategoryModel(id, command.name, command.description ?? null),
    );
  }
}
