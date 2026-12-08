import { AppError } from "@/shared/domain/errors";

import type { AdminAuthRepository } from "../ports";

/**
 * Valida el enlace del correo (`/admin/login?token=…`) y devuelve el id del desafío del código.
 * Un token vacío ni se envía: falla como uno vencido (`INVALID_TOKEN`) para ofrecer pedir otro.
 */
export async function verifyLink(repo: AdminAuthRepository, rawToken: string): Promise<string> {
  const token = rawToken.trim();
  if (!token) throw new AppError("INVALID_TOKEN", 401);
  return repo.verifyLink(token);
}
