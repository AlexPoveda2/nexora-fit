import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeAdminAuthRepository,
  SAMPLE_CHALLENGE_ID,
} from "@/test/fakes/fake-admin-auth-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { AdminLinkHandler } from "./admin-link-handler";

const TOKEN = "tok-del-correo";

const toCodeStep = `/admin/login?desafio=${SAMPLE_CHALLENGE_ID}`;

it("valida el enlace una sola vez (también en modo estricto) y pasa al paso del código sin el token", async () => {
  const adminAuth = new FakeAdminAuthRepository();
  renderWithContainer(<AdminLinkHandler token={TOKEN} />, { adminAuth }, { reactStrictMode: true });

  expect(screen.getByRole("status")).toHaveTextContent("Revisando el enlace…");
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(toCodeStep));
  expect(adminAuth.links).toEqual([TOKEN]);
});

it("si el enlace venció, lo dice y muestra el formulario para pedir otro", async () => {
  const adminAuth = new FakeAdminAuthRepository({
    linkErrors: [new AppError("INVALID_TOKEN", 401)],
  });
  renderWithContainer(<AdminLinkHandler token={TOKEN} />, { adminAuth });

  expect(await screen.findByText("El enlace venció o ya se usó. Pide uno nuevo.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Enviarme el enlace" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("si el código no salió (503 CODE_NOT_SENT), pide otro enlace sin reintentar", async () => {
  const adminAuth = new FakeAdminAuthRepository({
    linkErrors: [new AppError("CODE_NOT_SENT", 503)],
  });
  renderWithContainer(<AdminLinkHandler token={TOKEN} />, { adminAuth });

  expect(await screen.findByText("No pudimos enviarte el código. Pide otro enlace.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("si falló la red, se puede reintentar con el mismo enlace", async () => {
  const user = userEvent.setup();
  const adminAuth = new FakeAdminAuthRepository({
    linkErrors: [new AppError("NETWORK_ERROR", 0)],
  });
  renderWithContainer(<AdminLinkHandler token={TOKEN} />, { adminAuth });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(toCodeStep));
  expect(adminAuth.links).toEqual([TOKEN, TOKEN]);
});

it("si al reintentar el enlace ya no sirve, explica que el primer intento pudo usarlo", async () => {
  const user = userEvent.setup();
  const adminAuth = new FakeAdminAuthRepository({
    linkErrors: [new AppError("NETWORK_ERROR", 0), new AppError("INVALID_TOKEN", 401)],
  });
  renderWithContainer(<AdminLinkHandler token={TOKEN} />, { adminAuth });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByText(/El primer intento pudo usar el enlace/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Enviarme el enlace" })).toBeInTheDocument();
});
