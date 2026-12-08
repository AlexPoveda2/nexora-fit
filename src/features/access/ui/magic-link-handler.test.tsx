import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { MagicLinkHandler } from "./magic-link-handler";

const TOKEN = "a8YG2XPZwy_o8j05zdTgdMU1iGmGA5frc";

const expectReplaced = () =>
  waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/mis-planes"));

it("muestra la carga, entra con el token y va a «Mis planes» sin dejar el enlace en el historial", async () => {
  const access = new FakeAccessRepository();
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  expect(screen.getByRole("status")).toHaveTextContent("Abriendo tu sesión…");

  await expectReplaced();
  // Mientras llega «Mis planes» sigue la carga.
  expect(screen.getByRole("status")).toHaveTextContent("Abriendo tu sesión…");
  expect(access.magicLinks).toEqual([TOKEN]);
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it("en modo estricto (doble montaje) gasta el token una sola vez", async () => {
  const access = new FakeAccessRepository();
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access }, { reactStrictMode: true });

  await expectReplaced();
  expect(access.magicLinks).toEqual([TOKEN]);
});

it("avisa si al entrar se cerró la sesión del dispositivo más antiguo", async () => {
  const info = jest.spyOn(toast, "info");
  const access = new FakeAccessRepository({
    redeemResult: { studentName: "Laura", replacedOldestDevice: true },
  });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  await expectReplaced();
  expect(info).toHaveBeenCalledWith(
    "Cerramos tu sesión en el dispositivo más antiguo: tu código funciona en máximo 3.",
  );
});

it("con el enlace vencido o usado lo dice y ofrece pedir otro", async () => {
  const access = new FakeAccessRepository({
    magicLinkErrors: [new AppError("INVALID_TOKEN", 401)],
  });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  expect(await screen.findByRole("heading", { name: "Pide un enlace nuevo" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "El enlace venció o ya se usó. Pide uno nuevo.",
  );
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Enviarme el código" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ya tengo mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("otro error (p. ej. sin conexión) se puede reintentar con el mismo token", async () => {
  const user = userEvent.setup();
  const access = new FakeAccessRepository({ magicLinkErrors: [new AppError("NETWORK_ERROR", 0)] });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  await expectReplaced();
  expect(access.magicLinks).toEqual([TOKEN, TOKEN]);
});

it("un enlace que la API rechaza por otra razón (p. ej. cortado, 422) también ofrece pedir otro", async () => {
  const access = new FakeAccessRepository({
    magicLinkErrors: [new AppError("VALIDATION_ERROR", 422)],
  });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  expect(await screen.findByRole("heading", { name: "Pide un enlace nuevo" })).toBeInTheDocument();
  expect(screen.getByText("No pudimos usar este enlace. Pide uno nuevo.")).toBeInTheDocument();
  expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Reintentar" })).not.toBeInTheDocument();
});

it("con demasiados intentos se puede reintentar y también ir a entrar con el código", async () => {
  const access = new FakeAccessRepository({ magicLinkErrors: [new AppError("RATE_LIMITED", 429)] });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ya tengo mi código" })).toHaveAttribute(
    "href",
    "/acceder",
  );
});

it("un doble toque en «Reintentar» gasta el token una sola vez", async () => {
  const user = userEvent.setup();
  const access = new FakeAccessRepository({ magicLinkErrors: [new AppError("NETWORK_ERROR", 0)] });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  await user.dblClick(await screen.findByRole("button", { name: "Reintentar" }));

  await expectReplaced();
  expect(access.magicLinks).toEqual([TOKEN, TOKEN]);
});

it("si el reintento encuentra el token gastado, avisa que el primer intento pudo entrar", async () => {
  const user = userEvent.setup();
  const access = new FakeAccessRepository({
    magicLinkErrors: [new AppError("NETWORK_ERROR", 0), new AppError("INVALID_TOKEN", 401)],
  });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("heading", { name: "Pide un enlace nuevo" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Mis planes" })).toHaveAttribute("href", "/mis-planes");
});

it("sin reintento, el enlace vencido no menciona una sesión abierta", async () => {
  const access = new FakeAccessRepository({
    magicLinkErrors: [new AppError("INVALID_TOKEN", 401)],
  });
  renderWithContainer(<MagicLinkHandler token={TOKEN} />, { access });

  await screen.findByRole("heading", { name: "Pide un enlace nuevo" });
  expect(screen.queryByRole("link", { name: "Mis planes" })).not.toBeInTheDocument();
});
