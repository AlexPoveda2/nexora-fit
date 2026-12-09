import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { formatDate } from "@/shared/lib/format-date";
import {
  FakeDirectAccessRepository,
  sampleBuyer,
} from "@/test/fakes/fake-direct-access-repository";
import { renderWithContainer } from "@/test/render";

import { DirectAccessList } from "./direct-access-list";

beforeAll(() => {
  window.scrollTo = jest.fn();
  // Radix Select usa APIs de puntero y scroll que jsdom no trae.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});

const laura = sampleBuyer();
const pedro = sampleBuyer({
  keyId: "k-pedro",
  publicId: "P3DR0X",
  name: "Pedro Ruiz",
  email: "pedro@correo.com",
  whatsapp: null,
  active: false,
  daysLeft: 0,
  expiresAt: "2026-11-29T02:22:19Z",
  questionnaire: null,
});

function setup(directAccess = new FakeDirectAccessRepository({ buyers: [laura, pedro] })) {
  const user = userEvent.setup();
  renderWithContainer(<DirectAccessList />, { directAccess });
  return { user, directAccess };
}

it("lista a cada comprador con su ID, nombre, días y si envió el cuestionario", async () => {
  setup();

  const lauraRow = await screen.findByRole("button", { name: /A7K4Q9/ });
  expect(lauraRow).toHaveTextContent("Laura Gómez");
  expect(lauraRow).toHaveTextContent("Quedan 12 días");
  expect(lauraRow).toHaveTextContent("Cuestionario enviado");
  const pedroRow = screen.getByRole("button", { name: /P3DR0X/ });
  expect(pedroRow).toHaveTextContent(/Venció el/);
  expect(pedroRow).toHaveTextContent("Sin cuestionario");
  expect(screen.getByText("1–2 de 2")).toBeInTheDocument();
});

it("muestra el último día del acceso: expires_at es exclusivo (#179)", async () => {
  const ana = sampleBuyer({
    keyId: "k-ana",
    publicId: "ANA234",
    name: "Ana Paz",
    active: false,
    daysLeft: 0,
    // Medianoche del 1 de diciembre en Colombia: el último día fue el 30 de noviembre.
    expiresAt: "2026-12-01T05:00:00Z",
  });
  setup(new FakeDirectAccessRepository({ buyers: [ana] }));

  const row = await screen.findByRole("button", { name: /ANA234/ });
  expect(row).toHaveTextContent(`Venció el ${formatDate("2026-11-30T12:00:00-05:00")}`);
});

it("despliega el cuestionario con las respuestas en palabras", async () => {
  const { user } = setup();

  await user.click(await screen.findByRole("button", { name: /A7K4Q9/ }));

  const answers = screen.getByRole("region", { name: /A7K4Q9/ });
  expect(within(answers).getByText("Bajar de peso y aguantar 3 rounds")).toBeInTheDocument();
  expect(within(answers).getByText("Boxeo, Running")).toBeInTheDocument();
  expect(within(answers).getByText("Intermedio")).toBeInTheDocument();
  expect(within(answers).getByText("Rodilla derecha operada en 2024")).toBeInTheDocument();
  expect(within(answers).getByText("Lazo, Guantes y vendas")).toBeInTheDocument();
  expect(within(answers).getByText("29 años")).toBeInTheDocument();
  expect(within(answers).getByText(/WhatsApp \+573001112233/)).toBeInTheDocument();
  expect(within(answers).getByText(/editado el/)).toBeInTheDocument();
});

it("sin cuestionario lo dice al desplegar", async () => {
  const { user } = setup();

  await user.click(await screen.findByRole("button", { name: /P3DR0X/ }));

  expect(screen.getByText("Todavía no envía el cuestionario.")).toBeInTheDocument();
});

it("busca por el ID que llega por WhatsApp, aunque venga con «#»", async () => {
  const { user, directAccess } = setup();
  await screen.findByRole("button", { name: /A7K4Q9/ });

  await user.type(screen.getByLabelText("Buscar"), "#p3dr0x");

  await waitFor(() =>
    expect(screen.queryByRole("button", { name: /A7K4Q9/ })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole("button", { name: /P3DR0X/ })).toBeInTheDocument();
  expect(directAccess.calls.at(-1)?.query).toEqual({ q: "p3dr0x", active: "all", page: 1 });
});

it("filtra por acceso vigente o vencido", async () => {
  const { user, directAccess } = setup();
  await screen.findByRole("button", { name: /A7K4Q9/ });

  await user.click(screen.getByRole("combobox", { name: "Acceso" }));
  await user.click(await screen.findByRole("option", { name: "Vencidos" }));

  await waitFor(() =>
    expect(screen.queryByRole("button", { name: /A7K4Q9/ })).not.toBeInTheDocument(),
  );
  expect(directAccess.calls.at(-1)?.query.active).toBe("expired");
});

it("sin resultados lo dice", async () => {
  const { user } = setup();
  await screen.findByRole("button", { name: /A7K4Q9/ });

  await user.type(screen.getByLabelText("Buscar"), "ZZZZZZ");

  expect(await screen.findByText("Nadie coincide con esa búsqueda")).toBeInTheDocument();
});

it("pagina de a 20", async () => {
  const buyers = Array.from({ length: 25 }, (_, i) =>
    sampleBuyer({
      keyId: `k${i}`,
      publicId: `ID${String(i).padStart(4, "0")}`,
      name: `Alumno ${i}`,
    }),
  );
  const { user, directAccess } = setup(new FakeDirectAccessRepository({ buyers }));
  expect(await screen.findByText("1–20 de 25")).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Siguiente" }));

  expect(await screen.findByText("21–25 de 25")).toBeInTheDocument();
  expect(directAccess.calls.at(-1)).toEqual({
    query: { q: "", active: "all", page: 2 },
    pageSize: 20,
  });
});

it("si falla, deja reintentar", async () => {
  const { user } = setup(
    new FakeDirectAccessRepository({
      buyers: [laura],
      errors: [new AppError("RATE_LIMITED", 429)],
    }),
  );

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("button", { name: /A7K4Q9/ })).toBeInTheDocument();
});

it("sin compradores lo dice", async () => {
  setup(new FakeDirectAccessRepository());

  expect(await screen.findByText("Todavía nadie ha pagado el acceso directo")).toBeInTheDocument();
});

it("una página que se quedó sin filas (vencieron accesos) ofrece volver a la primera", async () => {
  const buyers = Array.from({ length: 25 }, (_, i) =>
    sampleBuyer({ keyId: `k${i}`, publicId: `ID${String(i).padStart(4, "0")}` }),
  );
  const directAccess = new FakeDirectAccessRepository({ buyers });
  const { user } = setup(directAccess);
  await user.click(await screen.findByRole("button", { name: "Siguiente" }));
  await screen.findByText("21–25 de 25");
  // Mientras tanto vencieron accesos y el filtro de vigentes deja la página 2 vacía.
  jest
    .spyOn(directAccess, "list")
    .mockResolvedValueOnce({ items: [], total: 20, page: 1, pageSize: 20 });

  await user.click(screen.getByRole("combobox", { name: "Acceso" }));
  await user.click(await screen.findByRole("option", { name: "Vigentes" }));

  expect(await screen.findByText("Esta página ya no tiene compradores")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Ir a la primera página" }));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
});

it("sin resultados de un nombre no habla del ID y «Ver todos» limpia la búsqueda", async () => {
  const { user } = setup();
  await screen.findByRole("button", { name: /A7K4Q9/ });

  await user.type(screen.getByLabelText("Buscar"), "Juana Pérez");
  expect(await screen.findByText("Nadie coincide con esa búsqueda")).toBeInTheDocument();
  expect(screen.queryByText(/Revisa el ID/)).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Ver todos" }));

  expect(await screen.findByRole("button", { name: /A7K4Q9/ })).toBeInTheDocument();
  expect(screen.getByLabelText("Buscar")).toHaveValue("");
});
