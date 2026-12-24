import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import { FakeKeysRepository, SAMPLE_PLANS, sampleKey } from "@/test/fakes/fake-keys-repository";
import { renderWithContainer } from "@/test/render";

import { KeyDetailView } from "./key-detail-view";

// Radix Select usa APIs de puntero y scroll que jsdom no trae.
beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});

const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

const laura = sampleKey({
  sessions: [
    {
      id: "s-1",
      device: ANDROID,
      ip: "181.50.1.2",
      createdAt: "2026-12-01T15:00:00Z",
      lastUsedAt: "2026-12-08T20:30:00Z",
    },
    {
      id: "s-2",
      device: IPHONE,
      ip: "181.50.1.3",
      createdAt: "2026-12-02T15:00:00Z",
      lastUsedAt: "2026-12-07T20:30:00Z",
    },
  ],
});
const marta = sampleKey({
  id: "k-marta",
  name: "Marta",
  email: "marta@correo.com",
  publicId: "MRT123",
});

function setup(keys = new FakeKeysRepository({ keys: [laura, marta] })) {
  const user = userEvent.setup();
  renderWithContainer(
    <>
      <KeyDetailView id={laura.id} />
      <Toaster />
    </>,
    { keys },
  );
  return { user, keys };
}

const actions = async () => within(await screen.findByRole("region", { name: "Acciones" }));
const dialog = () => within(screen.getByRole("alertdialog"));
const formDialog = () => within(screen.getByRole("dialog"));
/** Ningún código de acceso en pantalla (la API no lo devuelve; tampoco se inventa). */
const noCodeOnScreen = () =>
  expect(document.body.textContent).not.toMatch(/NXF-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}/);

describe("código de acceso", () => {
  it("reenviar pide confirmación y avisa a qué correo salió", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Reenviar código" }));
    expect(dialog().getByRole("heading")).toHaveTextContent(
      "¿Reenviar el código a laura@correo.com?",
    );
    await user.click(dialog().getByRole("button", { name: "Reenviar código" }));

    expect(await screen.findByText("Código reenviado a laura@correo.com.")).toBeInTheDocument();
    expect(keys.callsTo("resendCode")).toEqual([[laura.id]]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("si el correo no sale (503) lo dice y deja reintentar", async () => {
    const keys = new FakeKeysRepository({
      keys: [laura],
      errors: { resendCode: [new AppError("EMAIL_NOT_SENT", 503)] },
    });
    const { user } = setup(keys);

    await user.click((await actions()).getByRole("button", { name: "Reenviar código" }));
    await user.click(dialog().getByRole("button", { name: "Reenviar código" }));
    expect(
      await dialog().findByText("El correo no salió. Intenta de nuevo en un momento."),
    ).toBeInTheDocument();
    await user.click(dialog().getByRole("button", { name: "Reenviar de nuevo" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(keys.callsTo("resendCode")).toHaveLength(2);
  });

  it("mientras espera no se puede repetir ni cerrar", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    keys.resendCode = () => new Promise(() => undefined);
    const { user } = setup(keys);

    await user.click((await actions()).getByRole("button", { name: "Reenviar código" }));
    await user.click(dialog().getByRole("button", { name: "Reenviar código" }));

    expect(dialog().getByRole("button", { name: "Enviando…" })).toBeDisabled();
    expect(dialog().getByRole("button", { name: "Cancelar" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("regenerar avisa que cierra los dispositivos, nunca muestra el código y refresca el detalle", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Regenerar código" }));
    expect(dialog().getByText(/se cierran sus 2 dispositivos abiertos/)).toBeInTheDocument();
    expect(
      dialog().getByText(/le llega a laura@correo.com; aquí no se muestra/),
    ).toBeInTheDocument();
    await user.click(dialog().getByRole("button", { name: "Regenerar código" }));

    expect(
      await screen.findByText(
        "Código nuevo enviado a laura@correo.com. Se cerraron 2 dispositivos.",
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText("No tiene sesiones abiertas.")).toBeInTheDocument();
    expect(keys.callsTo("regenerateCode")).toEqual([[laura.id]]);
    noCodeOnScreen();
  });

  it("si el código nuevo no se pudo enviar lo deja escrito y sugiere reenviarlo", async () => {
    const { user } = setup(new FakeKeysRepository({ keys: [laura], emailSent: false }));

    await user.click((await actions()).getByRole("button", { name: "Regenerar código" }));
    await user.click(dialog().getByRole("button", { name: "Regenerar código" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El código ya cambió, pero el correo a laura@correo.com no salió. Usa «Reenviar código»",
    );
    noCodeOnScreen();

    // Al reenviarlo, el aviso ya no aplica.
    await user.click((await actions()).getByRole("button", { name: "Reenviar código" }));
    await user.click(dialog().getByRole("button", { name: "Reenviar código" }));
    await waitFor(() =>
      expect(screen.queryByText(/El código ya cambió, pero el correo/)).not.toBeInTheDocument(),
    );
  });
});

describe("dispositivos", () => {
  it("cierra uno con confirmación", async () => {
    const { user, keys } = setup();

    await user.click(
      await screen.findByRole("button", { name: "Cerrar sesión de Safari en iPhone" }),
    );
    expect(dialog().getByRole("heading")).toHaveTextContent(
      "¿Cerrar la sesión de Safari en iPhone?",
    );
    await user.click(dialog().getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByText("Se cerró 1 dispositivo.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Safari en iPhone")).not.toBeInTheDocument());
    expect(keys.callsTo("closeSessions")).toEqual([[laura.id, "s-2"]]);
  });

  it("cierra todos", async () => {
    const { user, keys } = setup();

    await user.click(
      (await actions()).getByRole("button", { name: "Cerrar todos los dispositivos" }),
    );
    expect(dialog().getByRole("heading")).toHaveTextContent("¿Cerrar sus 2 dispositivos abiertos?");
    await user.click(dialog().getByRole("button", { name: "Cerrar sesiones" }));

    expect(await screen.findByText("Se cerraron 2 dispositivos.")).toBeInTheDocument();
    expect(await screen.findByText("No tiene sesiones abiertas.")).toBeInTheDocument();
    expect(keys.callsTo("closeSessions")).toEqual([[laura.id]]);
    expect(
      screen.queryByRole("button", { name: "Cerrar todos los dispositivos" }),
    ).not.toBeInTheDocument();
  });
});

describe("editar datos", () => {
  it("al cambiar el correo avisa antes de guardar y guarda solo lo que cambió", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Editar datos" }));
    const email = formDialog().getByLabelText("Correo");
    await user.clear(email);
    await user.type(email, "laura.nueva@correo.com");
    expect(
      formDialog().getByText(/El código y la recuperación llegarán al correo nuevo/),
    ).toBeInTheDocument();
    await user.click(formDialog().getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("Datos del alumno guardados.")).toBeInTheDocument();
    expect(keys.callsTo("updateContact")).toEqual([
      [laura.id, { email: "laura.nueva@correo.com" }],
    ]);
    expect(
      within(screen.getByRole("region", { name: "Información personal" })).getByText(
        "laura.nueva@correo.com",
      ),
    ).toBeInTheDocument();
  });

  it("un correo de otro alumno ofrece abrirlo", async () => {
    const { user } = setup();

    await user.click((await actions()).getByRole("button", { name: "Editar datos" }));
    await user.clear(formDialog().getByLabelText("Correo"));
    await user.type(formDialog().getByLabelText("Correo"), "marta@correo.com");
    await user.click(formDialog().getByRole("button", { name: "Guardar cambios" }));

    expect(await formDialog().findByText(/Ya hay un alumno con ese correo/)).toBeInTheDocument();
    expect(formDialog().getByRole("link", { name: "Abrir ese alumno" })).toHaveAttribute(
      "href",
      "/admin/alumnos/k-marta",
    );
    expect(formDialog().getByLabelText("Correo")).toHaveAttribute("aria-invalid", "true");
  });

  it("un WhatsApp que no es de Colombia marca el campo sin llamar a la API", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Editar datos" }));
    await user.clear(formDialog().getByLabelText("WhatsApp (opcional)"));
    await user.type(formDialog().getByLabelText("WhatsApp (opcional)"), "12345");
    await user.click(formDialog().getByRole("button", { name: "Guardar cambios" }));

    expect(await formDialog().findByText(/celular de Colombia de 10 dígitos/)).toBeInTheDocument();
    expect(formDialog().getByLabelText("WhatsApp (opcional)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(keys.callsTo("updateContact")).toEqual([]);
  });

  it("sin cambios cierra sin llamar a la API", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Editar datos" }));
    await user.click(formDialog().getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByText("No había cambios que guardar.")).toBeInTheDocument();
    expect(keys.callsTo("updateContact")).toEqual([]);
  });
});

describe("accesos", () => {
  it("da una cortesía de un plan en un nivel y la muestra con su nivel", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Dar cortesía" }));
    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    // Los estándar y el personalizado de Laura; el de Marta no.
    expect(
      screen.getByRole("option", { name: "Plan de Laura (personalizado)" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /Plan de Marta/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Running" }));
    await user.click(formDialog().getByRole("radio", { name: "Intermedio" }));
    await user.clear(formDialog().getByLabelText("Días"));
    await user.type(formDialog().getByLabelText("Días"), "15");
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));

    expect(
      await screen.findByText("Cortesía agregada. No se envió ningún correo."),
    ).toBeInTheDocument();
    expect(keys.callsTo("grantCourtesy")).toEqual([
      [
        laura.id,
        {
          type: "plan",
          plan: SAMPLE_PLANS.find((plan) => plan.id === "p-run"),
          level: "intermediate",
          days: 15,
        },
      ],
    ]);
    const rows = within(screen.getByRole("region", { name: /Accesos/ })).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toContainEqual(
      expect.stringMatching(/^RunningIntermedioVigente.*Cortesía/),
    );
  });

  it("un plan estándar pide el nivel (NIV-1); el personalizado y el acceso directo no", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Dar cortesía" }));
    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    await user.click(screen.getByRole("option", { name: "Running" }));
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));
    expect(await formDialog().findByText("Elige el nivel.")).toBeInTheDocument();
    expect(keys.callsTo("grantCourtesy")).toEqual([]);
    await user.click(formDialog().getByRole("radio", { name: "Básico" }));
    expect(formDialog().queryByText("Elige el nivel.")).not.toBeInTheDocument();

    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    await user.click(screen.getByRole("option", { name: "Plan de Laura (personalizado)" }));
    expect(formDialog().queryByRole("radio", { name: "Básico" })).not.toBeInTheDocument();

    await user.click(
      formDialog().getByRole("radio", { name: "Acceso directo (WhatsApp con Sam)" }),
    );
    expect(formDialog().queryByRole("radio", { name: "Básico" })).not.toBeInTheDocument();
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));

    await waitFor(() =>
      expect(keys.callsTo("grantCourtesy")).toEqual([
        [laura.id, { type: "direct_access", plan: null, level: null, days: 30 }],
      ]),
    );
  });

  it("un nivel ya elegido que la API rechaza (LEVEL_UNAVAILABLE) sale como error general", async () => {
    const keys = new FakeKeysRepository({
      keys: [laura],
      errors: { grantCourtesy: [new AppError("LEVEL_UNAVAILABLE", 422)] },
    });
    const { user } = setup(keys);

    await user.click((await actions()).getByRole("button", { name: "Dar cortesía" }));
    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    await user.click(screen.getByRole("option", { name: "Running" }));
    await user.click(formDialog().getByRole("radio", { name: "Básico" }));
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));

    expect(await formDialog().findByText("Algo salió mal. Intenta de nuevo.")).toBeInTheDocument();
    expect(formDialog().queryByText("Elige el nivel.")).not.toBeInTheDocument();
  });

  it("cambiar a lo que no lleva nivel quita el aviso del nivel", async () => {
    const { user } = setup();

    await user.click((await actions()).getByRole("button", { name: "Dar cortesía" }));
    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    await user.click(screen.getByRole("option", { name: "Running" }));
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));
    expect(await formDialog().findByText("Elige el nivel.")).toBeInTheDocument();

    await user.click(formDialog().getByRole("combobox", { name: "Plan" }));
    await user.click(screen.getByRole("option", { name: "Plan de Laura (personalizado)" }));

    expect(formDialog().queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sin plan o con días fuera de rango marca el campo", async () => {
    const { user, keys } = setup();

    await user.click((await actions()).getByRole("button", { name: "Dar cortesía" }));
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));
    expect(await formDialog().findByText("Elige el plan.")).toBeInTheDocument();

    await user.click(
      formDialog().getByRole("radio", { name: "Acceso directo (WhatsApp con Sam)" }),
    );
    await user.clear(formDialog().getByLabelText("Días"));
    await user.type(formDialog().getByLabelText("Días"), "731");
    await user.click(formDialog().getByRole("button", { name: "Dar cortesía" }));
    expect(await formDialog().findByText("Escribe de 1 a 730 días.")).toBeInTheDocument();
    expect(keys.callsTo("grantCourtesy")).toEqual([]);
  });

  it("ajusta el último día de un acceso", async () => {
    const { user, keys } = setup();

    await user.click(await screen.findByRole("button", { name: "Ajustar Boxeo" }));
    expect(formDialog().getByText(/Hoy sirve hasta el 30\/11\/2027/)).toBeInTheDocument();
    const until = formDialog().getByLabelText("Último día");
    expect(until).toHaveValue("2027-11-30");
    await user.clear(until);
    await user.type(until, "2028-03-31");
    await user.click(formDialog().getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Boxeo: sirve hasta el 31/03/2028.")).toBeInTheDocument();
    expect(keys.callsTo("updateEntitlement")).toEqual([["e-box", { until: "2028-03-31" }]]);
    expect(screen.getByText(/– 31\/03\/2028/)).toBeInTheDocument();
  });

  it("una fecha fuera de lo que deja la API se explica con el rango", async () => {
    const { user, keys } = setup();

    await user.click(await screen.findByRole("button", { name: "Ajustar Boxeo" }));
    const until = formDialog().getByLabelText("Último día");
    await user.clear(until);
    await user.type(until, "2035-01-01");
    await user.click(formDialog().getByRole("button", { name: "Guardar" }));

    expect(
      await formDialog().findByText(/^Elige un día entre el .* y el 29\/11\/2029\.$/),
    ).toBeInTheDocument();
    expect(keys.callsTo("updateEntitlement")).toEqual([]);
  });

  it("si otro acceso lo reemplazó (superseded) lo explica", async () => {
    const keys = new FakeKeysRepository({
      keys: [laura],
      errors: {
        updateEntitlement: [
          new AppError("INVALID_ENTITLEMENT", 422, undefined, {
            field: "until",
            reason: "superseded",
          }),
        ],
      },
    });
    const { user } = setup(keys);

    await user.click(await screen.findByRole("button", { name: "Ajustar Boxeo" }));
    await user.click(formDialog().getByRole("button", { name: "Guardar" }));

    expect(
      await formDialog().findByText(
        "Este acceso ya venció y tiene otro vigente: ajusta el último.",
      ),
    ).toBeInTheDocument();
  });

  it("revocar avisa que no anula la orden, y el acceso queda sin acciones", async () => {
    const { user, keys } = setup();

    await user.click(await screen.findByRole("button", { name: "Revocar Boxeo" }));
    expect(
      dialog().getByText(/ni sus créditos. Si fue un reembolso, anula la orden/),
    ).toBeInTheDocument();
    expect(dialog().getByRole("link", { name: "NXF-ABAHT4" })).toHaveAttribute(
      "href",
      "/admin/ordenes/db5430e7-f211-42df-ba16-b74e181b9b20",
    );
    await user.click(dialog().getByRole("button", { name: "Revocar acceso" }));

    expect(await screen.findByText("Boxeo: acceso revocado.")).toBeInTheDocument();
    expect(keys.callsTo("updateEntitlement")).toEqual([["e-box", { revoked: true }]]);
    expect(screen.getByText("Revocado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Revocar Boxeo" })).not.toBeInTheDocument();
    // El botón que abrió el diálogo ya no existe: el foco va al título de la página.
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
  });
});
