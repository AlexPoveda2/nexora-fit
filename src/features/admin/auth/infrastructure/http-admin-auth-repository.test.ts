import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";

import { HttpAdminAuthRepository } from "./http-admin-auth-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de /api/v1/admin/auth/* y
// /api/v1/admin/me/password en la API local.
function fakeHttp(post: jest.Mock, get: jest.Mock = jest.fn()) {
  const http = { post, get };
  return { http, repo: new HttpAdminAuthRepository(http as unknown as AxiosInstance) };
}

describe("HttpAdminAuthRepository", () => {
  it("entra con correo, contraseña y Turnstile", async () => {
    const { http, repo } = fakeHttp(
      jest.fn().mockResolvedValue({ data: { status: "signed_in", challenge_id: null } }),
    );

    await expect(
      repo.login("sam@example.com", "una clave larga", "token-turnstile"),
    ).resolves.toEqual({ status: "signed_in" });
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/login", {
      email: "sam@example.com",
      password: "una clave larga",
      turnstile_token: "token-turnstile",
    });
  });

  it("devuelve el id del desafío cuando falta el código del mes", async () => {
    const { repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: { status: "code_required", challenge_id: "6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f" },
      }),
    );

    await expect(repo.login("sam@example.com", "una clave larga", "t")).resolves.toEqual({
      status: "code_required",
      challengeId: "6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f",
    });
  });

  it("pide el enlace de la contraseña (202 con el mensaje de siempre)", async () => {
    const { http, repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: {
          message: "Si el correo está autorizado, te llegará un enlace para crear tu contraseña.",
        },
      }),
    );

    await expect(repo.requestPasswordLink("sam@example.com", "t")).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/password/forgot", {
      email: "sam@example.com",
      turnstile_token: "t",
    });
  });

  it("guarda la contraseña con el token (204 sin cuerpo)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: "" }));

    await expect(repo.resetPassword("tok-123", "una clave larga")).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/password/reset", {
      token: "tok-123",
      password: "una clave larga",
    });
  });

  it("cambia la contraseña desde el panel (204 sin cuerpo)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: "" }));

    await expect(repo.changePassword("la vieja", "una clave nueva")).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/me/password", {
      current_password: "la vieja",
      new_password: "una clave nueva",
    });
  });

  it("manda el código con el id del desafío (204 sin cuerpo)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: "" }));

    await expect(repo.verifyOtp("desafio-1", "123456")).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/verify-otp", {
      challenge_id: "desafio-1",
      code: "123456",
    });
  });

  it("no oculta los errores que ya tradujo el cliente HTTP", async () => {
    const { repo } = fakeHttp(jest.fn().mockRejectedValue(new AppError("INVALID_CODE", 401)));

    await expect(repo.verifyOtp("desafio-1", "123456")).rejects.toMatchObject({
      code: "INVALID_CODE",
    });
  });

  it("lee el admin de la sesión", async () => {
    const admin = {
      id: "506eb9ca-2d4e-415c-b99d-c8e3072cb87f",
      email: "sam@example.com",
      name: "Sam",
    };
    const { http, repo } = fakeHttp(jest.fn(), jest.fn().mockResolvedValue({ data: admin }));

    await expect(repo.me()).resolves.toEqual(admin);
    expect(http.get).toHaveBeenCalledWith("/api/v1/admin/me");
  });

  it("cierra la sesión del panel (204 sin cuerpo)", async () => {
    const { http, repo } = fakeHttp(jest.fn().mockResolvedValue({ data: "" }));

    await expect(repo.logout()).resolves.toBeUndefined();
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/logout");
  });
});
