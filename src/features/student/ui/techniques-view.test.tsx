import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository } from "@/test/fakes/fake-playback-repository";
import { FakeStudentRepository } from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";

import { TechniquesView } from "./techniques-view";

beforeAll(() => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});

function setup(slug = "boxeo", student = new FakeStudentRepository()) {
  const playback = new FakePlaybackRepository();
  renderWithContainer(<TechniquesView slug={slug} />, {
    student,
    playback,
    mediaEngine: new FakeMediaEngine(),
  });
  return { student, playback };
}

it("agrupa los videos por categoría, en el orden de la API, con título y duración", async () => {
  setup();

  expect(screen.getByRole("heading", { level: 1, name: "Técnicas" })).toBeInTheDocument();
  const golpes = await screen.findByRole("region", { name: "Golpes" });
  const defensas = screen.getByRole("region", { name: "Defensas" });
  expect(golpes.compareDocumentPosition(defensas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  const recto = within(golpes).getByRole("button", { name: "Ver video: Golpe recto, 1:35" });
  expect(within(recto).getByText("1:35")).toHaveClass("tabular-nums");
  // Sin duración, no se inventa una.
  expect(within(golpes).getByRole("button", { name: "Ver video: Golpe cruzado" })).toBeVisible();
  expect(
    within(defensas).getByRole("button", { name: "Ver video: Esquiva lateral, 1:02" }),
  ).toBeVisible();
});

it("vuelve al plan con su nombre", async () => {
  setup();

  expect(await screen.findByRole("link", { name: "Boxeo" })).toHaveAttribute(
    "href",
    "/mis-planes/boxeo",
  );
});

it("un poster abre el reproductor con ese video y la categoría", async () => {
  const { playback } = setup();

  await userEvent.click(await screen.findByRole("button", { name: /Golpe cruzado/ }));

  const dialog = await screen.findByRole("dialog", { name: "Golpe cruzado" });
  expect(within(dialog).getByText("Golpes")).toBeInTheDocument();
  expect(playback.requested).toEqual(["BOX-GOL-002"]);
});

it("si la miniatura no carga, queda el fondo con ▶", async () => {
  setup();

  const recto = await screen.findByRole("button", { name: /Golpe recto/ });
  const img = recto.querySelector("img");
  expect(img).not.toBeNull();
  fireEvent.error(img!);

  await waitFor(() => expect(recto.querySelector("img")).toBeNull());
});

it("sin videos, lo explica", async () => {
  setup("p-3h8k2q");

  expect(await screen.findByText("Aún no hay técnicas")).toBeInTheDocument();
});

it("sin acceso, muestra «Desbloquear» y vuelve a Mis planes", async () => {
  setup("gimnasio");

  expect(
    await screen.findByRole("heading", { level: 1, name: "No tienes acceso a este plan" }),
  ).toBeInTheDocument();
  expect(await screen.findByRole("link", { name: "Desbloquear" })).toHaveAttribute(
    "href",
    "/checkout/plan-gimnasio",
  );
  expect(screen.getByRole("link", { name: "Mis planes" })).toHaveAttribute("href", "/mis-planes");
});

it("si falla, muestra el error y reintenta", async () => {
  const offline = new AppError("NETWORK_ERROR", 0);
  const student = new FakeStudentRepository({ errors: { techniques: [offline, offline] } });
  setup("boxeo", student);

  expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent(
    "Revisa tu conexión",
  );
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("region", { name: "Golpes" })).toBeInTheDocument();
});
