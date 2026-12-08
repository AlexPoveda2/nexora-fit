import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { FakeAccessRepository } from "@/test/fakes/fake-access-repository";
import { mockRouter } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { OTHER_SESSIONS_CLOSED, SessionMenu } from "./session-menu";

function setup(access = new FakeAccessRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<SessionMenu />, { access });
  const openMenu = async () =>
    user.click(await screen.findByRole("button", { name: /Laura Prueba/ }));
  return { user, access, openMenu };
}

it("muestra el nombre del alumno y, en el menú, su correo y las dos acciones", async () => {
  const { openMenu } = setup();

  await openMenu();

  expect(screen.getByText("laura@correo.com")).toBeInTheDocument();
  expect(
    screen.getByRole("menuitem", { name: "Cerrar sesión en otros dispositivos" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Cerrar sesión" })).toBeInTheDocument();
});

it("mientras carga /me el botón sigue disponible y se llama «Tu cuenta»", () => {
  renderWithContainer(<SessionMenu />);

  expect(screen.getByRole("button", { name: "Tu cuenta" })).toBeEnabled();
});

it("si /me falla por otra razón, el menú sigue sirviendo para cerrar sesión", async () => {
  const user = userEvent.setup();
  const access = new FakeAccessRepository({ student: new AppError("NETWORK_ERROR", 0) });
  renderWithContainer(<SessionMenu />, { access });

  await waitFor(() => expect(access.meCalls).toBeGreaterThan(0));
  await user.click(screen.getByRole("button", { name: "Tu cuenta" }));
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

  await waitFor(() => expect(access.logouts).toBe(1));
});

it("«Cerrar sesión» cierra la sesión sin confirmar y va a /acceder sin dejar la página en el historial", async () => {
  const { user, access, openMenu } = setup();

  await openMenu();
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/acceder"));
  expect(access.logouts).toBe(1);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

it("si cerrar sesión falla, lo avisa y se queda", async () => {
  const error = jest.spyOn(toast, "error");
  const access = new FakeAccessRepository({ logoutErrors: [new AppError("NETWORK_ERROR", 0)] });
  const { user, openMenu } = setup(access);

  await openMenu();
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

  await waitFor(() => expect(error).toHaveBeenCalled());
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("cerrar otros dispositivos pide confirmación y, al confirmar, avisa y cierra el diálogo", async () => {
  const success = jest.spyOn(toast, "success");
  const { user, access, openMenu } = setup();

  await openMenu();
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión en otros dispositivos" }));
  const dialog = await screen.findByRole("alertdialog", {
    name: "¿Cerrar sesión en tus otros dispositivos?",
  });
  expect(access.revokeOthersCalls).toBe(0);
  await user.click(screen.getByRole("button", { name: "Cerrar otras sesiones" }));

  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  expect(access.revokeOthersCalls).toBe(1);
  expect(success).toHaveBeenCalledWith(OTHER_SESSIONS_CLOSED);
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("«Cancelar» no cierra nada", async () => {
  const { user, access, openMenu } = setup();

  await openMenu();
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión en otros dispositivos" }));
  await user.click(await screen.findByRole("button", { name: "Cancelar" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(access.revokeOthersCalls).toBe(0);
});

it("si cerrar otros dispositivos falla, el error queda en el diálogo abierto", async () => {
  const access = new FakeAccessRepository({
    revokeOthersErrors: [new AppError("NETWORK_ERROR", 0)],
  });
  const { user, openMenu } = setup(access);

  await openMenu();
  await user.click(screen.getByRole("menuitem", { name: "Cerrar sesión en otros dispositivos" }));
  await user.click(await screen.findByRole("button", { name: "Cerrar otras sesiones" }));

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
});
