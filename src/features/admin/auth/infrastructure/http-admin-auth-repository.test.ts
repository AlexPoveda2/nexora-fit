import type { AxiosInstance } from "axios";

import { AppError } from "@/shared/domain/errors";

import { HttpAdminAuthRepository } from "./http-admin-auth-repository";

// Prueba de contrato (guía front §11.2): respuestas reales de /api/v1/admin/auth/* en la API
// local de develop.
function fakeHttp(post: jest.Mock, get: jest.Mock = jest.fn()) {
  const http = { post, get };
  return { http, repo: new HttpAdminAuthRepository(http as unknown as AxiosInstance) };
}

describe("HttpAdminAuthRepository", () => {
  it("pide el enlace con el correo y el token de Turnstile", async () => {
    const { http, repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: { message: "Si el correo está autorizado, te llegará un enlace para entrar." },
      }),
    );

    await expect(repo.requestLogin("sam@example.com", "token-turnstile")).resolves.toBeUndefined();

    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/login", {
      email: "sam@example.com",
      turnstile_token: "token-turnstile",
    });
  });

  it("valida el enlace y devuelve el id del desafío", async () => {
    const { http, repo } = fakeHttp(
      jest.fn().mockResolvedValue({
        data: { challenge_id: "6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f" },
      }),
    );

    await expect(repo.verifyLink("tok-123")).resolves.toBe("6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f");
    expect(http.post).toHaveBeenCalledWith("/api/v1/admin/auth/verify-link", {
      token: "tok-123",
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
