import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import {
  FakeDirectAccessRepository,
  sampleBuyer,
} from "@/test/fakes/fake-direct-access-repository";
import { FakeKeysRepository, sampleKey } from "@/test/fakes/fake-keys-repository";
import { renderWithContainer } from "@/test/render";

import { StudentAccessView } from "./student-access-view";

const laura = sampleKey();
const pedro = sampleKey({
  id: "k-pedro",
  publicId: "P3DR0X",
  name: "Pedro Ruiz",
  email: "pedro@correo.com",
  whatsapp: null,
  active: false,
  expiresAt: null,
  entitlements: [],
});
const marta = sampleKey({
  id: "k-marta",
  publicId: "MRT4AA",
  name: "Marta Díaz",
  email: "marta@correo.com",
  entitlements: [
    {
      id: "e-directo",
      type: "direct_access",
      plan: null,
      order: null,
      startsAt: "2026-12-01T05:00:00Z",
      endsAt: "2027-12-31T05:00:00Z",
      revoked: false,
      active: true,
      awaitingAuthorizationSince: null,
    },
  ],
  questionnaire: {
    goal: "Bajar de peso",
    sports: ["BOX"],
    level: "basic",
    daysAvailable: 3,
    injuries: null,
    equipment: [],
    age: 31,
    submittedAt: "2026-12-01T15:00:00Z",
    updatedAt: "2026-12-01T15:00:00Z",
  },
});

function setup({
  keys = new FakeKeysRepository({ keys: [laura, pedro, marta] }),
  directAccess = new FakeDirectAccessRepository(),
}: { keys?: FakeKeysRepository; directAccess?: FakeDirectAccessRepository } = {}) {
  const user = userEvent.setup();
  renderWithContainer(<StudentAccessView />, { keys, directAccess });
  return { user, keys, directAccess };
}

const list = () => screen.findByRole("region", { name: "Alumnos" });
const panel = () => screen.getByRole("region", { name: "Accesos del alumno" });

it("muestra todos los alumnos con su estado, sin elegir ninguno", async () => {
  setup();

  const students = await list();
  expect(await within(students).findByRole("button", { name: /Laura Gómez/ })).toHaveTextContent(
    /FRLAU2.*laura@correo\.com.*Con acceso/,
  );
  expect(within(students).getByRole("button", { name: /Pedro Ruiz/ })).toHaveTextContent(
    "Sin acceso",
  );
  expect(within(students).getByText("3 alumnos")).toBeInTheDocument();
  expect(within(panel()).getByText("Elige un alumno")).toBeInTheDocument();
});

it("filtra mientras se escribe, también por el ID pegado con «#»", async () => {
  const { user, keys } = setup();
  const students = await list();
  await within(students).findByRole("button", { name: /Laura Gómez/ });

  await user.type(screen.getByLabelText("Buscar"), "#p3dr");

  expect(await within(students).findByText("1 alumno")).toBeInTheDocument();
  expect(within(students).getByRole("button", { name: /Pedro Ruiz/ })).toBeInTheDocument();
  expect(within(students).queryByRole("button", { name: /Laura Gómez/ })).not.toBeInTheDocument();
  // Se espera a que deje de escribir: no se busca letra por letra.
  expect(keys.searchCalls.map((call) => call.query.q)).toEqual(["", "p3dr"]);
});

it("al elegir un alumno muestra sus accesos a la derecha y lleva a su ficha", async () => {
  const { user } = setup();
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: /Laura Gómez/ }));

  const detail = panel();
  expect(await within(detail).findByRole("heading", { name: "Laura Gómez" })).toBeInTheDocument();
  const accesses = within(detail).getByRole("region", { name: /Accesos/ });
  expect(accesses).toHaveTextContent(/Boxeo.*Vigente/);
  expect(within(detail).getByRole("link", { name: /Ver ficha completa/ })).toHaveAttribute(
    "href",
    `/admin/alumnos/${laura.id}`,
  );
  expect(within(students).getByRole("button", { name: /Laura Gómez/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  // No hay acciones aquí: se ajusta o revoca desde la ficha.
  expect(within(detail).queryByRole("button", { name: /Revocar/ })).not.toBeInTheDocument();
});

it("muestra el acceso directo como cortesía y el cuestionario cerrado hasta abrirlo", async () => {
  const { user } = setup();
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: /Marta Díaz/ }));

  const detail = panel();
  expect(await within(detail).findByText("Acceso directo")).toBeInTheDocument();
  expect(within(detail).getByText(/Cortesía/)).toBeInTheDocument();
  expect(within(detail).queryByText("Bajar de peso")).not.toBeInTheDocument();
  await user.click(within(detail).getByRole("button", { name: "Ver las respuestas" }));
  expect(within(detail).getByText("Bajar de peso")).toBeInTheDocument();
});

it("un alumno sin accesos lo dice", async () => {
  const { user } = setup();
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: /Pedro Ruiz/ }));

  expect(await within(panel()).findByText("No tiene accesos.")).toBeInTheDocument();
  expect(within(panel()).getByText("Nunca ha tenido acceso")).toBeInTheDocument();
});

it("«Volver a la lista» deja de mostrar al alumno", async () => {
  const { user } = setup();
  const students = await list();
  await user.click(await within(students).findByRole("button", { name: /Laura Gómez/ }));
  await within(panel()).findByRole("heading", { name: "Laura Gómez" });

  await user.click(within(panel()).getByRole("button", { name: "Volver a la lista" }));

  expect(within(panel()).getByText("Elige un alumno")).toBeInTheDocument();
});

it("con acceso directo lista solo a quien pagó, con sus días y el cuestionario", async () => {
  const directAccess = new FakeDirectAccessRepository({
    buyers: [
      sampleBuyer({ keyId: marta.id, name: "Marta Díaz", publicId: "MRT4AA", daysLeft: 2 }),
      sampleBuyer({
        keyId: pedro.id,
        name: "Pedro Ruiz",
        publicId: "P3DR0X",
        active: false,
        daysLeft: 0,
        expiresAt: "2026-11-29T02:22:19Z",
        questionnaire: null,
      }),
    ],
  });
  const { user } = setup({ directAccess });
  const students = await list();
  await within(students).findByRole("button", { name: /Laura Gómez/ });

  await user.click(screen.getByRole("button", { name: "Con acceso directo" }));

  expect(await within(students).findByRole("button", { name: /Marta Díaz/ })).toHaveTextContent(
    "Quedan 2 días",
  );
  expect(within(students).getByRole("button", { name: /Pedro Ruiz/ })).toHaveTextContent(
    /Venció el.*Sin cuestionario/,
  );
  expect(within(students).queryByRole("button", { name: /Laura Gómez/ })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Con acceso directo" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await user.click(within(students).getByRole("button", { name: /Marta Díaz/ }));
  expect(await within(panel()).findByRole("heading", { name: "Marta Díaz" })).toBeInTheDocument();
});

it("trae 50 alumnos y el resto con «Cargar más»", async () => {
  const many = Array.from({ length: 60 }, (_, i) =>
    sampleKey({
      id: `k-${i}`,
      publicId: `ID${String(i).padStart(4, "0")}`,
      name: `Alumno ${i}`,
      email: `a${i}@correo.com`,
    }),
  );
  const { user, keys } = setup({ keys: new FakeKeysRepository({ keys: many }) });
  const students = await list();

  expect(await within(students).findByText("50 de 60 alumnos")).toBeInTheDocument();
  await user.click(within(students).getByRole("button", { name: "Cargar más" }));

  expect(await within(students).findByText("60 alumnos")).toBeInTheDocument();
  expect(within(students).getByRole("button", { name: /Alumno 59/ })).toBeInTheDocument();
  expect(within(students).queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  expect(keys.searchCalls.map((call) => [call.query.page, call.pageSize])).toEqual([
    [1, 50],
    [2, 50],
  ]);
});

it("sin resultados deja borrar la búsqueda", async () => {
  const { user } = setup();
  const students = await list();
  await within(students).findByRole("button", { name: /Laura Gómez/ });

  await user.type(screen.getByLabelText("Buscar"), "nadie");
  expect(await within(students).findByText("Nadie coincide con esa búsqueda")).toBeInTheDocument();
  await user.click(within(students).getByRole("button", { name: "Borrar la búsqueda" }));

  expect(await within(students).findByText("3 alumnos")).toBeInTheDocument();
  expect(screen.getByLabelText("Buscar")).toHaveValue("");
});

it("si la lista falla deja reintentar", async () => {
  const keys = new FakeKeysRepository({
    keys: [laura],
    errors: { search: [new AppError("RATE_LIMITED", 429)] },
  });
  const { user } = setup({ keys });
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: "Reintentar" }));

  expect(await within(students).findByRole("button", { name: /Laura Gómez/ })).toBeInTheDocument();
});

it("un alumno que ya no existe lo dice en vez de un error", async () => {
  const keys = new FakeKeysRepository({
    keys: [laura],
    errors: { get: [new AppError("NOT_FOUND", 404)] },
  });
  const { user } = setup({ keys });
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: /Laura Gómez/ }));

  expect(await within(panel()).findByText("Ese alumno ya no existe")).toBeInTheDocument();
});

it("en el celular, al elegir un alumno el foco pasa a su nombre cuando carga", async () => {
  const { user } = setup();
  const students = await list();

  await user.click(await within(students).findByRole("button", { name: /Laura Gómez/ }));

  expect(await within(panel()).findByRole("heading", { name: "Laura Gómez" })).toHaveFocus();
});

it("con acceso directo un código de acceso no se busca ahí (iría en la URL)", async () => {
  const { user, directAccess } = setup();
  await within(await list()).findByRole("button", { name: /Laura Gómez/ });
  await user.click(screen.getByRole("button", { name: "Con acceso directo" }));
  const before = directAccess.calls.length;

  await user.type(screen.getByLabelText("Buscar"), "NXF-7KQ4-P9DM");

  expect(
    await screen.findByText("Un código de acceso se busca en «Todos los alumnos»"),
  ).toBeInTheDocument();
  expect(directAccess.calls.slice(before).map((call) => call.query.q)).not.toContain(
    "NXF-7KQ4-P9DM",
  );
  await user.click(screen.getByRole("button", { name: "Buscar en todos los alumnos" }));
  expect(screen.getByRole("button", { name: "Todos los alumnos" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("si falla «Cargar más», sigue viendo lo que ya tenía y avisa", async () => {
  const many = Array.from({ length: 55 }, (_, i) =>
    sampleKey({ id: `k-${i}`, publicId: `ID${i}`, name: `Alumno ${i}`, email: `a${i}@c.com` }),
  );
  const keys = new FakeKeysRepository({
    keys: many,
    errors: { search: [undefined, new AppError("RATE_LIMITED", 429)] },
  });
  const { user } = setup({ keys });
  const students = await list();
  await within(students).findByText("50 de 55 alumnos");

  await user.click(within(students).getByRole("button", { name: "Cargar más" }));

  expect(await within(students).findByRole("alert")).toHaveTextContent(
    "No pudimos traer más alumnos",
  );
  expect(within(students).getByRole("button", { name: /Alumno 0/ })).toBeInTheDocument();
});
