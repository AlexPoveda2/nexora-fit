import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { formatDate } from "@/shared/lib/format-date";
import { FakeKeysRepository, sampleKey } from "@/test/fakes/fake-keys-repository";
import { renderWithContainer } from "@/test/render";

import { KeyDetailView } from "./key-detail-view";

const full = sampleKey({
  entitlements: [
    {
      id: "e-vencido",
      type: "plan",
      plan: { id: "p-run", slug: "running", name: "Running", isCustom: false },
      order: { id: "o-viejo", reference: "NXF-VIEJO1" },
      startsAt: "2025-01-01T05:00:00Z",
      endsAt: "2026-01-01T05:00:00Z",
      revoked: false,
      active: false,
      level: null,
      awaitingAuthorizationSince: null,
    },
    {
      id: "e-cola",
      type: "plan",
      plan: { id: "p-box", slug: "boxeo", name: "Boxeo", isCustom: false },
      order: { id: "o-renov", reference: "NXF-RENOV1" },
      startsAt: "2099-01-01T05:00:00Z",
      endsAt: "2100-01-01T05:00:00Z",
      revoked: false,
      active: false,
      level: "intermediate",
      awaitingAuthorizationSince: null,
    },
    {
      id: "e-cortesia",
      type: "direct_access",
      plan: null,
      order: null,
      startsAt: "2026-11-29T05:00:00Z",
      endsAt: "2099-12-11T05:00:00Z",
      revoked: false,
      active: true,
      level: null,
      awaitingAuthorizationSince: null,
    },
    {
      id: "e-propio",
      type: "plan",
      plan: { id: "p-laura", slug: "plan-de-laura", name: "Plan de Laura", isCustom: true },
      order: null,
      startsAt: "2026-11-29T05:00:00Z",
      endsAt: "2027-06-27T05:00:00Z",
      revoked: true,
      active: false,
      level: null,
      awaitingAuthorizationSince: null,
    },
  ],
  sessions: [
    {
      id: "s-1",
      device:
        "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      ip: "181.50.1.2",
      createdAt: "2026-12-01T15:00:00Z",
      lastUsedAt: "2026-12-08T20:30:00Z",
    },
  ],
  orders: [
    {
      id: "o-1",
      reference: "NXF-ABAHT4",
      status: "refunded",
      productName: "Pack completo",
      amountCop: 80000,
      createdAt: "2026-12-08T15:00:00Z",
      approvedAt: "2026-12-08T15:02:00Z",
    },
    {
      id: "o-renov",
      reference: "NXF-RENOV1",
      status: "approved",
      productName: "Plan Boxeo",
      amountCop: 224000,
      createdAt: "2026-12-06T15:00:00Z",
      approvedAt: "2026-12-06T15:01:00Z",
    },
    {
      id: "o-2",
      reference: "NXF-RARO01",
      status: "algo_nuevo",
      productName: null,
      amountCop: 160000,
      createdAt: "2026-12-07T15:00:00Z",
      approvedAt: null,
    },
  ],
  ordersTruncated: true,
  credits: [
    {
      id: "c-1",
      kind: "pack_upgrade",
      amountCop: 160000,
      // Medianoche del 14 en Colombia: el último día en que sirve es el 13.
      expiresAt: "2027-12-14T05:00:00Z",
      state: "reserved",
      origin: { id: "o-origen", reference: "NXF-NAKP24" },
      usedBy: { id: "o-link", reference: "NXF-LINK01" },
    },
  ],
  questionnaire: {
    goal: "Bajar de peso",
    sports: ["BOX"],
    level: "basic",
    daysAvailable: 3,
    injuries: "Rodilla izquierda",
    equipment: ["Lazo"],
    age: 30,
    submittedAt: "2026-12-09T02:30:00Z",
    updatedAt: "2026-12-09T02:30:00Z",
  },
});

function setup(keys = new FakeKeysRepository({ keys: [full] }), id = full.id) {
  const user = userEvent.setup();
  renderWithContainer(<KeyDetailView id={id} />, { keys });
  return { user, keys };
}

const section = (name: RegExp | string) => within(screen.getByRole("region", { name }));

it("muestra nombre, ID, estado y datos de contacto; vuelve a Alumnos", async () => {
  setup();

  expect(await screen.findByRole("heading", { level: 1, name: "Laura Gómez" })).toBeInTheDocument();
  expect(screen.getByText("FRLAU2")).toHaveClass("font-mono");
  expect(screen.getByText("Con acceso")).toBeInTheDocument();
  const datos = section("Información personal");
  expect(datos.getByText("laura@correo.com")).toBeInTheDocument();
  expect(datos.getByText("+573001112233")).toBeInTheDocument();
  // `ends_at` es exclusivo: termina el 1/12 a medianoche, sirve hasta el 30/11.
  expect(datos.getByText("30/11/2027")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Alumnos" })).toHaveAttribute("href", "/admin/alumnos");
});

it("accesos: vigentes primero, programados, vencidos y revocados; con su nivel y su orden o «Cortesía»", async () => {
  setup();

  const accesos = await screen.findByRole("region", { name: /Accesos/ });
  const rows = within(accesos).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent)).toEqual([
    expect.stringMatching(/^Acceso directoVigente.*Cortesía/),
    expect.stringMatching(/^BoxeoIntermedioProgramado.*NXF-RENOV1/),
    expect.stringMatching(/^RunningTodos los nivelesVencido.*NXF-VIEJO1/),
    expect.stringMatching(/^Plan de LauraPersonalizadoRevocado/),
  ]);
  // Los revocados no tienen acciones; los demás, «Ajustar» y «Revocar».
  expect(within(rows[3]!).queryByRole("button")).not.toBeInTheDocument();
  expect(
    within(rows[0]!).getByRole("button", { name: "Ajustar Acceso directo" }),
  ).toBeInTheDocument();
  expect(within(rows[1]!).getByRole("link", { name: "NXF-RENOV1" })).toHaveAttribute(
    "href",
    "/admin/ordenes/o-renov",
  );
});

it("un plan personalizado que espera a Sam: sin fechas ni «Ajustar», enlace para autorizarlo", async () => {
  const keys = new FakeKeysRepository({
    keys: [
      sampleKey({
        entitlements: [
          {
            id: "e-espera",
            type: "plan",
            plan: { id: "p-laura", slug: "plan-de-laura", name: "Plan de Laura", isCustom: true },
            order: { id: "o-laura", reference: "NXF-LAURA1" },
            startsAt: "2026-12-08T15:00:00Z",
            endsAt: "2027-01-07T15:00:00Z",
            revoked: false,
            active: false,
            level: null,
            awaitingAuthorizationSince: "2026-12-08T15:00:00Z",
          },
        ],
      }),
    ],
  });
  setup(keys, sampleKey().id);

  const accesos = await screen.findByRole("region", { name: /Accesos/ });
  const row = within(accesos).getByRole("listitem");
  expect(within(row).getByText("Por autorizar")).toBeInTheDocument();
  expect(
    within(row).getByText(`Pagado el ${formatDate("2026-12-08T15:00:00Z")}`),
  ).toBeInTheDocument();
  expect(within(row).queryByText(/–/)).not.toBeInTheDocument();
  expect(within(row).queryByRole("button", { name: /Ajustar/ })).not.toBeInTheDocument();
  expect(within(row).getByRole("link", { name: "Autorizar Plan de Laura" })).toHaveAttribute(
    "href",
    "/admin/personalizados/p-laura",
  );
  expect(within(row).getByRole("button", { name: /Revocar/ })).toBeInTheDocument();
});

it("dispositivos en palabras, con último uso e IP", async () => {
  setup();

  const dispositivos = await screen.findByRole("region", { name: /Dispositivos/ });
  expect(within(dispositivos).getByText("Chrome en Android")).toBeInTheDocument();
  expect(within(dispositivos).getByText(/IP 181\.50\.1\.2/)).toBeInTheDocument();
});

it("órdenes con su estado y, si hay más, el enlace a Ventas por el correo", async () => {
  setup();

  const ordenes = await screen.findByRole("region", { name: /Órdenes/ });
  expect(within(ordenes).getByRole("link", { name: "NXF-ABAHT4" })).toHaveAttribute(
    "href",
    "/admin/ordenes/o-1",
  );
  expect(within(ordenes).getByText("Reembolsada")).toBeInTheDocument();
  expect(within(ordenes).getByText("Estado desconocido")).toBeInTheDocument();
  expect(within(ordenes).getByText(/Producto eliminado/)).toBeInTheDocument();
  // El nivel sale de los accesos que dio la orden (NIV-1); sin accesos con nivel, no se muestra.
  expect(within(ordenes).getByText(/Plan Boxeo · Intermedio · /)).toBeInTheDocument();
  expect(within(ordenes).getByText(/^Pack completo · /)).toBeInTheDocument();
  expect(
    within(ordenes).getByRole("link", { name: "Ver todas sus órdenes en Ventas" }),
  ).toHaveAttribute("href", "/admin/ordenes?q=laura%40correo.com");
});

it("créditos con su estado y las órdenes que lo generaron y lo tienen reservado", async () => {
  setup();

  const creditos = await screen.findByRole("region", { name: /Créditos/ });
  expect(within(creditos).getByText(/Mejora al pack/)).toBeInTheDocument();
  expect(within(creditos).getByText("Reservado")).toBeInTheDocument();
  expect(within(creditos).getByText(/Reservado en/)).toBeInTheDocument();
  expect(
    within(creditos).getByText(`Vence el ${formatDate("2027-12-13T12:00:00-05:00")}`),
  ).toBeInTheDocument();
  expect(within(creditos).getByRole("link", { name: "NXF-LINK01" })).toHaveAttribute(
    "href",
    "/admin/ordenes/o-link",
  );
});

it("el cuestionario (datos de salud) está cerrado hasta que se abre", async () => {
  const { user } = setup();

  const cuestionario = await screen.findByRole("region", { name: "Cuestionario" });
  expect(within(cuestionario).queryByText("Rodilla izquierda")).not.toBeInTheDocument();
  await user.click(within(cuestionario).getByRole("button", { name: "Ver las respuestas" }));
  expect(within(cuestionario).getByText("Rodilla izquierda")).toBeInTheDocument();
  expect(within(cuestionario).getByText("Bajar de peso")).toBeInTheDocument();
});

it("un alumno sin nada: lo dice en cada sección y no muestra créditos", async () => {
  const empty = sampleKey({ active: false, expiresAt: null, entitlements: [], whatsapp: null });
  setup(new FakeKeysRepository({ keys: [empty] }));

  expect(await screen.findByText("No tiene accesos.")).toBeInTheDocument();
  expect(screen.getByText("Sin acceso")).toBeInTheDocument();
  expect(screen.getByText("Nunca ha tenido acceso")).toBeInTheDocument();
  expect(screen.getByText("No tiene sesiones abiertas.")).toBeInTheDocument();
  expect(screen.getByText("No tiene órdenes.")).toBeInTheDocument();
  expect(screen.getByText("No lo ha enviado.")).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: /Créditos/ })).not.toBeInTheDocument();
});

it("un id que no existe", async () => {
  setup(new FakeKeysRepository(), "no-existe");

  expect(await screen.findByText("Este alumno no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Buscar alumnos" })).toHaveAttribute(
    "href",
    "/admin/alumnos",
  );
});

it("si falla deja reintentar", async () => {
  const keys = new FakeKeysRepository({
    keys: [full],
    errors: { get: [new AppError("RATE_LIMITED", 429)] },
  });
  const { user } = setup(keys);

  await user.click(await screen.findByRole("button", { name: "Reintentar" }));

  expect(await screen.findByRole("heading", { level: 1, name: "Laura Gómez" })).toBeInTheDocument();
});
