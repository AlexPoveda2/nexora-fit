import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";

import { InvalidPasswordError } from "../../domain/password";
import { resetPassword } from "./reset-password";

it("guarda la contraseña con el token del enlace", async () => {
  const repo = new FakeAdminAuthRepository();

  await resetPassword(repo, { token: " tok-123 ", password: "una clave larga" });

  expect(repo.resets).toEqual([{ token: "tok-123", password: "una clave larga" }]);
});

it("una contraseña corta no llega a la API ni gasta el enlace", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(resetPassword(repo, { token: "tok-123", password: "corta" })).rejects.toThrow(
    InvalidPasswordError,
  );
  expect(repo.resets).toEqual([]);
});

it("un token vacío falla como vencido sin llamar a la API", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(
    resetPassword(repo, { token: "  ", password: "una clave larga" }),
  ).rejects.toMatchObject({ code: "INVALID_TOKEN" });
  expect(repo.resets).toEqual([]);
});
