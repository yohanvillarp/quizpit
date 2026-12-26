import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { CategoryModel } from '@/quiz/domain/models/category.model';
import { ICategoryRepository } from '@/quiz/domain/ports/out/category.repository';

@Injectable()
export class PrismaCategoryRepository implements ICategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(hasQuestions = false): Promise<CategoryModel[]> {
    const categories = hasQuestions
      ? await this.prisma.category.findMany({
          where: {
            quizzes: {
              some: {
                questions: {
                  some: {},
                },
              },
            },
          },
        })
      : await this.prisma.category.findMany();

    return categories.map(
      (c) => new CategoryModel(c.id, c.name, c.description ?? null),
    );
  }

  async create(category: CategoryModel): Promise<CategoryModel> {
    const created = await this.prisma.category.create({
      data: {
        id: category.id,
        name: category.name,
        description: category.description,
      },
    });

    return new CategoryModel(
      created.id,
      created.name,
      created.description ?? null,
    );
  }

  async upsert(category: CategoryModel): Promise<CategoryModel> {
    const upserted = await this.prisma.category.upsert({
      where: { id: category.id },
      update: {},
      create: {
        id: category.id,
        name: category.name,
        description: category.description,
      },
    });

    return new CategoryModel(
      upserted.id,
      upserted.name,
      upserted.description ?? null,
    );
  }
}
