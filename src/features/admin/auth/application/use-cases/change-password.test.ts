import { AppError } from "@/shared/domain/errors";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";

import { InvalidPasswordError } from "../../domain/password";
import { changePassword } from "./change-password";

it("manda la actual y la nueva tal cual", async () => {
  const repo = new FakeAdminAuthRepository();

  await changePassword(repo, { currentPassword: "la vieja", newPassword: "una clave nueva" });

  expect(repo.changes).toEqual([{ currentPassword: "la vieja", newPassword: "una clave nueva" }]);
});

it("una nueva muy larga no llega a la API", async () => {
  const repo = new FakeAdminAuthRepository();

  await expect(
    changePassword(repo, { currentPassword: "la vieja", newPassword: "x".repeat(129) }),
  ).rejects.toThrow(InvalidPasswordError);
  expect(repo.changes).toEqual([]);
});

it("deja pasar los errores de la API", async () => {
  const repo = new FakeAdminAuthRepository({
    changeErrors: [new AppError("WRONG_PASSWORD", 422)],
  });

  await expect(
    changePassword(repo, { currentPassword: "mal", newPassword: "una clave nueva" }),
  ).rejects.toMatchObject({ code: "WRONG_PASSWORD" });
});
