import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeCustomPlansRepository, STUDENTS } from "@/test/fakes/fake-custom-plans-repository";
import { renderWithContainer } from "@/test/render";

import { NewCustomPlanView } from "./new-custom-plan-view";

beforeAll(() => {
  // cmdk desplaza el elemento activo; jsdom no trae scrollIntoView.
  Element.prototype.scrollIntoView ??= () => undefined;
});

function setup(customPlans = new FakeCustomPlansRepository()) {
  const user = userEvent.setup();
  renderWithContainer(<NewCustomPlanView />, { customPlans });
  return { user, customPlans };
}

type User = ReturnType<typeof userEvent.setup>;

async function pickStudent(user: User, query: string, name: string) {
  await user.type(screen.getByRole("combobox", { name: "Alumno" }), query);
  await user.click(await screen.findByRole("option", { name: new RegExp(name) }));
}

async function fill(user: User, { name = "Boxeo + Running", price = "400.000" } = {}) {
  await pickStudent(user, "laura", "Laura Gómez");
  await user.type(screen.getByLabelText("Nombre del plan"), name);
  await user.type(screen.getByLabelText("Precio (COP)"), price);
}

it("busca al alumno, crea el plan y muestra el desglose de la API con el link", async () => {
  const { user, customPlans } = setup();
  await fill(user, { name: "  Boxeo + Running  " });

  // Elegido, se ve su tarjeta en vez del buscador.
  expect(screen.queryByRole("combobox", { name: "Alumno" })).not.toBeInTheDocument();
  expect(screen.getByText(/laura@correo.com/)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText("Link de pago listo")).toBeInTheDocument();
  expect(customPlans.callsTo("create")).toEqual([
    [{ keyId: STUDENTS[0]!.keyId, name: "Boxeo + Running", priceCop: 400_000 }],
  ]);
  expect(screen.getByText("Precio del plan").nextSibling).toHaveTextContent("$ 400.000");
  expect(screen.getByText("Crédito del acceso directo").nextSibling).toHaveTextContent(
    /menos\s*\$ 80.000/,
  );
  expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent("$ 320.000");
  expect(screen.getByLabelText("Link de pago")).toHaveValue("https://checkout.wompi.co/l/abc123");
  expect(screen.getByRole("link", { name: "Armar las rutinas" })).toHaveAttribute(
    "href",
    "/admin/planes/plan-1",
  );
});

it("copia el link y avisa si el navegador no deja copiar", async () => {
  const { user } = setup();
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  await user.click(await screen.findByRole("button", { name: "Copiar link de pago" }));
  expect(await navigator.clipboard.readText()).toBe("https://checkout.wompi.co/l/abc123");
  expect(screen.getByRole("button", { name: "Link copiado" })).toBeInTheDocument();

  jest.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
  await user.click(screen.getByRole("button", { name: "Link copiado" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("cópialo a mano");
});

it("sin crédito lo dice, y «Crear otro» deja el formulario vacío", async () => {
  const { user } = setup(new FakeCustomPlansRepository({ credit: 0 }));
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText("Sin crédito")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Crear otro" }));

  expect(screen.getByRole("combobox", { name: "Alumno" })).toHaveValue("");
  expect(screen.getByLabelText("Nombre del plan")).toHaveValue("");
});

it("valida los tres campos antes de llamar a la API y enfoca al alumno", async () => {
  const { user, customPlans } = setup();

  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText("Elige al alumno.")).toBeInTheDocument();
  expect(screen.getByText("Escribe el nombre del plan.")).toBeInTheDocument();
  expect(screen.getByText("Escribe el precio del plan.")).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Alumno" })).toHaveFocus();
  expect(customPlans.callsTo("create")).toEqual([]);

  await user.type(screen.getByLabelText("Precio (COP)"), "1.000");
  expect(await screen.findByText(/entre \$ 1.500 y \$ 20.000.000/)).toBeInTheDocument();
});

it("pide 2 letras, avisa si no hay resultados y marca a quien no tiene acceso", async () => {
  const { user } = setup();
  const search = screen.getByRole("combobox", { name: "Alumno" });

  await user.type(search, "p");
  expect(screen.getByText("Escribe al menos 2 letras.")).toBeInTheDocument();

  await user.type(search, "edro");
  const option = await screen.findByRole("option", { name: /Pedro Ruiz/ });
  expect(within(option).getByText("Sin acceso")).toBeInTheDocument();

  await user.clear(search);
  await user.type(search, "zzz");
  expect(await screen.findByText("No encontramos alumnos con esa búsqueda.")).toBeInTheDocument();
});

it("marca el campo que rechaza la API sin repetir el error abajo", async () => {
  const customPlans = new FakeCustomPlansRepository({
    errors: {
      create: [new AppError("INVALID_CUSTOM_PLAN", 422, undefined, { field: "price_cop" })],
    },
  });
  const { user } = setup(customPlans);
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  const price = screen.getByLabelText("Precio (COP)");
  await waitFor(() => expect(price).toHaveFocus());
  expect(price).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText(/entre \$ 1.500 y \$ 20.000.000/)).toBeInTheDocument();
  expect(screen.queryByText("Revisa los datos del plan personalizado.")).not.toBeInTheDocument();
});

it("si Wompi no responde, dice que no se creó nada y deja reintentar", async () => {
  const customPlans = new FakeCustomPlansRepository({
    errors: { create: [new AppError("PAYMENT_PROVIDER_UNAVAILABLE", 503)] },
  });
  const { user } = setup(customPlans);
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText(/Wompi no respondió y no se creó nada/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText("Link de pago listo")).toBeInTheDocument();
  expect(customPlans.callsTo("create")).toHaveLength(2);
});

it("si el alumno ya no existe, vuelve el buscador con el foco y el aviso", async () => {
  const customPlans = new FakeCustomPlansRepository({
    errors: { create: [new AppError("INVALID_CUSTOM_PLAN", 422, undefined, { field: "key_id" })] },
  });
  const { user } = setup(customPlans);
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));

  expect(await screen.findByText("Ese alumno ya no existe. Búscalo de nuevo.")).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Alumno" })).toHaveFocus();
});

it("«Cambiar» vuelve al buscador con el foco", async () => {
  const { user } = setup();
  await pickStudent(user, "laura", "Laura Gómez");

  await user.click(screen.getByRole("button", { name: "Cambiar" }));

  expect(screen.getByRole("combobox", { name: "Alumno" })).toHaveFocus();
});

it("si hay más coincidencias de las que se ven, pide afinar la búsqueda", async () => {
  const { user } = setup(new FakeCustomPlansRepository({ pageSize: 1 }));

  await user.type(screen.getByRole("combobox", { name: "Alumno" }), "correo");

  expect(await screen.findByText(/Hay 1 más con esa búsqueda/)).toBeInTheDocument();
  expect(screen.getAllByRole("option")).toHaveLength(1);
});

it("«Cambiar» tras un envío fallido no marca error antes de tiempo", async () => {
  const customPlans = new FakeCustomPlansRepository({
    errors: { create: [new AppError("PAYMENT_PROVIDER_UNAVAILABLE", 503)] },
  });
  const { user } = setup(customPlans);
  await fill(user);
  await user.click(screen.getByRole("button", { name: "Generar link de pago" }));
  await screen.findByText(/Wompi no respondió/);

  await user.click(screen.getByRole("button", { name: "Cambiar" }));

  expect(screen.queryByText("Elige al alumno.")).not.toBeInTheDocument();
});
