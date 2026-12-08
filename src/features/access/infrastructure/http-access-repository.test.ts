import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";

import { HttpAccessRepository } from "./http-access-repository";

// Prueba de contrato (guía front §11.2): respuesta real de POST /api/v1/access/redeem en la API
// local de develop.
const redeemResponse = { name: "Laura Prueba", replaced_oldest_device: true };

function fakeHttp(post: jest.Mock, get: jest.Mock = jest.fn()) {
  const http = { post, get };
  return { http, repo: new HttpAccessRepository(http as unknown as AxiosInstance) };
}

describe("HttpAccessRepository", () => {
  it("entra con el código y mapea la respuesta", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: redeemResponse }));

    const result = await repo.redeem("NXF-7KQ4-P9DM");

    expect(http.post).toHaveBeenCalledWith("/api/v1/access/redeem", {
      code: "NXF-7KQ4-P9DM",
      turnstile_token: null,
    });
    expect(result).toEqual({ studentName: "Laura Prueba", replacedOldestDevice: true });
  });

  it("manda el token del captcha cuando lo hay", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: redeemResponse }));

    await repo.redeem("NXF-7KQ4-P9DM", "token-turnstile");

    expect(http.post).toHaveBeenCalledWith("/api/v1/access/redeem", {
      code: "NXF-7KQ4-P9DM",
      turnstile_token: "token-turnstile",
    });
  });

  it("no oculta los errores que ya tradujo el cliente HTTP", async () => {
    const { repo } = fakeHttp(jest.fn().mockRejectedValue(new AppError("CAPTCHA_REQUIRED", 403)));

    await expect(repo.redeem("NXF-7KQ4-P9DM")).rejects.toMatchObject({
      code: "CAPTCHA_REQUIRED",
    });
  });

  it("pide recuperar el acceso con el correo y el token del captcha", async () => {
    // Respuesta real de la API (202), igual exista o no el correo.
    const { http, repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: { message: "Si el correo tiene compras, te llegará un mensaje con tu acceso." },
      }),
    );

    await expect(repo.recover("laura@correo.com", "token-turnstile")).resolves.toBeUndefined();

    expect(http.post).toHaveBeenCalledWith("/api/v1/access/recover", {
      email: "laura@correo.com",
      turnstile_token: "token-turnstile",
    });
  });

  it("entra con el token del enlace del correo y mapea la respuesta", async () => {
    // Misma respuesta que /access/redeem (RedeemCodeResponse) más la cookie de sesión.
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: redeemResponse }));

    const result = await repo.redeemMagicLink("a8YG2XPZwy_o8j05zdTgdMU1iGmGA5frc");

    expect(http.post).toHaveBeenCalledWith("/api/v1/access/magic-link", {
      token: "a8YG2XPZwy_o8j05zdTgdMU1iGmGA5frc",
    });
    expect(result).toEqual({ studentName: "Laura Prueba", replacedOldestDevice: true });
  });

  it("lee el alumno de la sesión y mapea la respuesta", async () => {
    // Respuesta real de GET /api/v1/me en la API local de develop.
    const { http, repo } = fakeHttp(
      jest.fn(),
      jest.fn().mockResolvedValue({
        data: { name: "Laura Prueba", email: "laura@correo.com", public_id: "A7K4Q9" },
      }),
    );

    const student = await repo.me();

    expect(http.get).toHaveBeenCalledWith("/api/v1/me");
    expect(student).toEqual({
      name: "Laura Prueba",
      email: "laura@correo.com",
      publicId: "A7K4Q9",
    });
  });

  it("cierra la sesión y las de otros dispositivos (204 sin cuerpo)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: "" }));

    await expect(repo.logout()).resolves.toBeUndefined();
    await expect(repo.revokeOthers()).resolves.toBeUndefined();

    expect(http.post).toHaveBeenNthCalledWith(1, "/api/v1/me/logout");
    expect(http.post).toHaveBeenNthCalledWith(2, "/api/v1/me/sessions/revoke-others");
  });
});
