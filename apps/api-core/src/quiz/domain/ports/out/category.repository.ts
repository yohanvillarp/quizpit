import { CategoryModel } from '@/quiz/domain/models/category.model';

export const CATEGORY_REPOSITORY = Symbol('CATEGORY_REPOSITORY');

export interface ICategoryRepository {
  findAll(hasQuestions?: boolean): Promise<CategoryModel[]>;
  create(category: CategoryModel): Promise<CategoryModel>;
  upsert(category: CategoryModel): Promise<CategoryModel>;
}
