import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { hardNavigate } from "@/shared/lib/hard-navigation";
import { FakeAdminAuthRepository } from "@/test/fakes/fake-admin-auth-repository";
import { mockNavigation } from "@/test/next-navigation";
import { renderWithContainer } from "@/test/render";

import { AdminShell } from "./admin-shell";

jest.mock("@/shared/lib/hard-navigation", () => ({ hardNavigate: jest.fn() }));
const navigate = jest.mocked(hardNavigate);
beforeEach(() => navigate.mockReset());

function setup(pathname = "/admin", adminAuth = new FakeAdminAuthRepository()) {
  mockNavigation.pathname = pathname;
  const user = userEvent.setup();
  renderWithContainer(
    <AdminShell>
      <p>Contenido</p>
    </AdminShell>,
    { adminAuth },
  );
  // jsdom no aplica los media queries: las dos navegaciones están en el DOM.
  const [sidebar, bottom] = screen.getAllByRole("navigation", { name: "Secciones del panel" });
  return { user, adminAuth, sidebar: sidebar!, bottom: bottom! };
}

it("la navegación inferior tiene Inicio, Ventas, Alumnos, Videos y «Más», con ícono y etiqueta", () => {
  const { bottom } = setup();

  expect(
    within(bottom)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Dashboard", "Ventas", "Alumnos", "Videos"]);
  expect(within(bottom).getByRole("button", { name: "Más" })).toBeInTheDocument();
});

it("la barra lateral lleva todas las secciones y marca la activa", () => {
  const { sidebar } = setup("/admin/videos/BOX-GOL-001");

  expect(within(sidebar).getAllByRole("link")).toHaveLength(9);
  expect(within(sidebar).getByRole("link", { name: "Videos" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(within(sidebar).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
    "aria-current",
  );
});

it("la barra superior muestra la sección actual", () => {
  setup("/admin/videos");

  expect(screen.getByRole("banner")).toHaveTextContent("Videos");
});

it("muestra el admin de la sesión", async () => {
  setup();

  expect((await screen.findAllByText("sam@example.com")).length).toBeGreaterThan(0);
});

it("«Más» abre el resto de las secciones y la sesión", async () => {
  const { user, bottom } = setup();

  await user.click(within(bottom).getByRole("button", { name: "Más" }));

  const sheet = await screen.findByRole("dialog", { name: "Más" });
  expect(
    within(sheet)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Planes", "Personalizados", "Productos", "Acceso directo", "Mi cuenta"]);
  expect(within(sheet).getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
});

it("«Cerrar sesión» cierra la sesión del panel y recarga en el login sin dejar el panel en el historial", async () => {
  const { user, adminAuth } = setup();

  await user.click(
    within(screen.getByRole("complementary")).getByRole("button", { name: "Cerrar sesión" }),
  );

  await waitFor(() => expect(navigate).toHaveBeenCalledWith("/admin/login", { replace: true }));
  expect(adminAuth.logouts).toBe(1);
});

it("si cerrar sesión falla, lo dice junto al botón y se queda", async () => {
  const { user } = setup(
    "/admin",
    new FakeAdminAuthRepository({ logoutErrors: [new AppError("NETWORK_ERROR", 0)] }),
  );

  await user.click(
    within(screen.getByRole("complementary")).getByRole("button", { name: "Cerrar sesión" }),
  );

  expect(await screen.findByRole("alert")).toHaveTextContent("Revisa tu conexión");
  expect(navigate).not.toHaveBeenCalled();
});

it("si /admin/me falla por otra razón, lo dice y deja reintentar", async () => {
  const { user } = setup(
    "/admin",
    new FakeAdminAuthRepository({ admin: new AppError("FORBIDDEN", 403) }),
  );
  const aside = within(screen.getByRole("complementary"));

  await user.click(await aside.findByRole("button", { name: "Reintentar" }));
  expect(aside.getByText("No pudimos cargar tu cuenta.")).toBeInTheDocument();
});

it("en una sección de «Más», el botón dice dónde se está", () => {
  const { bottom } = setup("/admin/planes");

  expect(within(bottom).getByRole("button", { name: "Más (estás en Planes)" })).toBeInTheDocument();
});
