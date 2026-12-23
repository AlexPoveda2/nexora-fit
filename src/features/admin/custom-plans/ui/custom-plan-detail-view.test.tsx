import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import { AppError } from "@/shared/domain/errors";
import { Toaster } from "@/shared/ui/sonner";
import type { CustomPlan } from "@/features/admin/custom-plans/domain/custom-plan";
import {
  awaitingCustomPlan,
  FakeCustomPlansRepository,
  sampleCustomPlan,
} from "@/test/fakes/fake-custom-plans-repository";
import { renderWithContainer } from "@/test/render";

import { CustomPlanDetailView } from "./custom-plan-detail-view";

const PLAN_ID = sampleCustomPlan().id;

afterEach(() => toast.dismiss());

const expired: Partial<CustomPlan> = {
  paymentStatus: "expired",
  paymentLinkUrl: null,
  paymentLinkExpiresAt: "2026-12-05T02:29:30Z",
};

function setup(plan: Partial<CustomPlan> = {}, options: { errors?: object } = {}) {
  const customPlans = new FakeCustomPlansRepository({
    plans: [sampleCustomPlan(plan)],
    ...options,
  });
  const user = userEvent.setup();
  renderWithContainer(<CustomPlanDetailView id={PLAN_ID} />, { customPlans });
  return { user, customPlans };
}

it("muestra el estado, el desglose de la API, el link y el enlace al editor", async () => {
  setup();

  expect(
    await screen.findByRole("heading", { name: "Calistenia + Running para Laura" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Pendiente de pago")).toBeInTheDocument();
  expect(screen.getByText(/A7K4Q9/)).toBeInTheDocument();
  expect(screen.getByText("Precio del plan").nextSibling).toHaveTextContent("$ 400.000");
  expect(screen.getByText("Crédito del acceso directo").nextSibling).toHaveTextContent(
    /menos\s*\$ 80.000/,
  );
  expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent("$ 320.000");
  expect(screen.getByLabelText("Link de pago")).toHaveValue("https://checkout.wompi.co/l/abc123");
  expect(screen.getByText(/Vence el .* y sirve para un solo pago/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Armar las rutinas" })).toHaveAttribute(
    "href",
    `/admin/planes/${PLAN_ID}`,
  );
  expect(screen.getByText("NXF-Q2W8E4")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Generar nuevo link" })).not.toBeInTheDocument();
});

it("copia el link y avisa si el navegador no deja copiar", async () => {
  const { user } = setup();

  await user.click(await screen.findByRole("button", { name: "Copiar link de pago" }));
  expect(await navigator.clipboard.readText()).toBe("https://checkout.wompi.co/l/abc123");
  expect(screen.getByRole("button", { name: "Link copiado" })).toBeInTheDocument();

  jest.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
  await user.click(screen.getByRole("button", { name: "Link copiado" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("cópialo a mano");
});

it("sin crédito lo dice", async () => {
  setup({ creditCop: 0, totalCop: 400_000 });

  expect(await screen.findByText("Sin crédito")).toBeInTheDocument();
});

it("con el link vencido genera otro y lo muestra listo para copiar", async () => {
  const { user, customPlans } = setup(expired);

  expect(await screen.findByText("Link vencido")).toBeInTheDocument();
  expect(screen.queryByLabelText("Link de pago")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Generar nuevo link" }));

  expect(await screen.findByLabelText("Link de pago")).toHaveValue(
    "https://checkout.wompi.co/l/renew1",
  );
  expect(screen.getByText("Pendiente de pago")).toBeInTheDocument();
  expect(customPlans.callsTo("renewLink")).toEqual([[PLAN_ID]]);
});

it("si el link acaba de vencer, dice desde qué hora se puede renovar", async () => {
  const { user } = setup(expired, {
    errors: {
      renewLink: [
        new AppError("PAYMENT_LINK_NOT_RENEWABLE", 409, undefined, {
          reason: "recently_expired",
          renewable_at: "2026-12-09T03:00:00Z",
        }),
      ],
    },
  });

  await user.click(await screen.findByRole("button", { name: "Generar nuevo link" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    /podrás generar otro desde el .*10:00/,
  );
});

it("si Wompi falla al renovar, lo dice y deja reintentar", async () => {
  const { user, customPlans } = setup(expired, {
    errors: { renewLink: [new AppError("PAYMENT_PROVIDER_UNAVAILABLE", 503)] },
  });

  await user.click(await screen.findByRole("button", { name: "Generar nuevo link" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Wompi no está disponible");

  await user.click(screen.getByRole("button", { name: "Generar nuevo link" }));
  await waitFor(() => expect(customPlans.callsTo("renewLink")).toHaveLength(2));
  expect(await screen.findByLabelText("Link de pago")).toBeInTheDocument();
});

it("pagado y autorizado: «Renovar el plan» genera el link de renovación (PER-9)", async () => {
  const { user, customPlans } = setup({
    paymentStatus: "approved",
    published: true,
    paymentLinkUrl: null,
    accessStatus: "active",
    accessExpiresAt: "2027-01-11T15:00:00Z",
  });

  await user.click(await screen.findByRole("button", { name: "Renovar el plan" }));

  expect(await screen.findByLabelText("Link de renovación")).toHaveValue(
    "https://checkout.wompi.co/l/renew1",
  );
  expect(screen.getByText("Renovación por pagar")).toBeInTheDocument();
  expect(screen.queryByText("Pendiente de pago")).not.toBeInTheDocument();
  expect(screen.getByText(/se suman 365 días al vencimiento/)).toBeInTheDocument();
  expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent("$ 400.000");
  expect(customPlans.callsTo("renewLink")).toEqual([[PLAN_ID]]);
});

it("si el link de renovación vence sin pago, se genera otro de renovación", async () => {
  const { user, customPlans } = setup({
    ...expired,
    renewal: true,
    accessStatus: "active",
    creditCop: 0,
    totalCop: 400_000,
  });

  expect(await screen.findByText("Renovación vencida")).toBeInTheDocument();
  expect(screen.getByText(/El link de renovación venció sin pago/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Renovar el plan" }));

  expect(await screen.findByLabelText("Link de renovación")).toBeInTheDocument();
  expect(customPlans.callsTo("renewLink")).toEqual([[PLAN_ID]]);
});

it("si la API no deja renovar, explica el motivo", async () => {
  const { user } = setup(
    { paymentStatus: "approved", paymentLinkUrl: null, accessStatus: "expired" },
    {
      errors: {
        renewLink: [
          new AppError("PAYMENT_LINK_NOT_RENEWABLE", 409, undefined, {
            reason: "awaiting_authorization",
          }),
        ],
      },
    },
  );

  await user.click(await screen.findByRole("button", { name: "Renovar el plan" }));

  expect(await screen.findByText(/autorízalo antes de renovarlo/)).toBeInTheDocument();
});

it("pagado sin acceso que renovar no ofrece link ni renovación", async () => {
  setup({ paymentStatus: "approved", published: true, paymentLinkUrl: null });

  expect(await screen.findByText("Pagado.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Copiar|Generar/ })).not.toBeInTheDocument();
});

it("con el alumno borrado lo dice", async () => {
  setup({ student: null });

  expect(
    await screen.findByText(/El código de acceso del alumno ya no existe/),
  ).toBeInTheDocument();
});

it("si el plan no existe, lo dice con un enlace a la lista", async () => {
  const customPlans = new FakeCustomPlansRepository();
  renderWithContainer(<CustomPlanDetailView id="no-existe" />, { customPlans });

  expect(await screen.findByText("Este plan personalizado no existe")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver los planes personalizados" })).toHaveAttribute(
    "href",
    "/admin/personalizados",
  );
});

it("un id mal escrito (422 de la API) también es «no existe»", async () => {
  const customPlans = new FakeCustomPlansRepository({
    errors: { get: [new AppError("VALIDATION_ERROR", 422)] },
  });
  renderWithContainer(<CustomPlanDetailView id="abc" />, { customPlans });

  expect(await screen.findByText("Este plan personalizado no existe")).toBeInTheDocument();
});

describe("acceso (politicas.md PER-3, PER-4)", () => {
  function setupAwaiting(errors: object = {}) {
    const customPlans = new FakeCustomPlansRepository({
      plans: [
        awaitingCustomPlan({ awaitingSince: new Date(Date.now() - 6 * 86_400_000).toISOString() }),
      ],
      errors,
    });
    const user = userEvent.setup();
    renderWithContainer(<CustomPlanDetailView id={PLAN_ID} />, { customPlans });
    return { user, customPlans };
  }

  it("pagado y esperando: cuántos días lleva y «Autorizar acceso» tras confirmar", async () => {
    const { user, customPlans } = setupAwaiting();

    expect(await screen.findByText(/Espera hace 6 días/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Renovar el plan" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Por autorizar").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Autorizar acceso/ }));
    const confirm = screen.getByRole("alertdialog", {
      name: "¿Autorizar el acceso a Calistenia + Running para Laura?",
    });
    expect(confirm).toHaveTextContent("Laura Gómez puede entrar desde ahora y su mes empieza hoy");
    expect(customPlans.callsTo("authorize")).toEqual([]);
    await user.click(within(confirm).getByRole("button", { name: "Autorizar acceso" }));

    expect(await screen.findByText(/El alumno ya puede entrar hasta el/)).toBeInTheDocument();
    expect(customPlans.callsTo("authorize")).toEqual([[PLAN_ID]]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Autorizar acceso/ })).not.toBeInTheDocument();
  });

  it("si ya no hay pago esperando, cierra la confirmación y lo avisa", async () => {
    const { user, customPlans } = setupAwaiting({
      authorize: [new AppError("NOTHING_TO_AUTHORIZE", 409)],
    });
    render(<Toaster />);

    await user.click(await screen.findByRole("button", { name: /Autorizar acceso/ }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Autorizar acceso" }),
    );

    expect(await screen.findByText(/ya no tiene un pago esperando/)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    // Vuelve a pedir el plan para mostrar su estado real.
    await waitFor(() => expect(customPlans.callsTo("get").length).toBeGreaterThan(1));
  });

  it("autorizar avisa que le llegó el correo al alumno", async () => {
    const { user } = setupAwaiting();
    render(<Toaster />);

    await user.click(await screen.findByRole("button", { name: /Autorizar acceso/ }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Autorizar acceso" }),
    );

    expect(
      await screen.findByText("Acceso autorizado: le avisamos a Laura Gómez por correo."),
    ).toBeInTheDocument();
  });

  it("sin pagar no hay sección de acceso", async () => {
    setup();

    await screen.findByRole("heading", { name: "Calistenia + Running para Laura" });
    expect(screen.queryByRole("heading", { name: "Acceso" })).not.toBeInTheDocument();
  });
});
