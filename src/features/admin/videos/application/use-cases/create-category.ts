import { checkNewCategory, type NewCategory } from "../../domain/category";
import type { Category } from "../../domain/video";
import type { VideosRepository } from "../ports";

export type CreateCategoryInput = { sport: string; category: NewCategory };

/** Nueva categoría de un deporte, con el código en mayúsculas y validada antes de mandarla. */
export async function createCategory(
  repo: VideosRepository,
  { sport, category }: CreateCategoryInput,
): Promise<Category> {
  return repo.createCategory(sport, checkNewCategory(category));
}
