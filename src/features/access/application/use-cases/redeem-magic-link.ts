import { AppError } from "@/shared/domain/errors";

import type { AccessRepository, RedeemResult } from "../ports";

/**
 * Entrar con el enlace del correo (`/acceder?token=…`, planeación §5.6). Un token vacío ni se
 * envía: falla como uno vencido (`INVALID_TOKEN`) para ofrecer pedir otro.
 */
export async function redeemMagicLink(
  repo: AccessRepository,
  rawToken: string,
): Promise<RedeemResult> {
  const token = rawToken.trim();
  if (!token) throw new AppError("INVALID_TOKEN", 401);
  return repo.redeemMagicLink(token);
}
