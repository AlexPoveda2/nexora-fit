import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeCheckoutRepository, sampleQuote } from "@/test/fakes/fake-checkout-repository";
import { renderWithContainer } from "@/test/render";

import { CheckoutView } from "./checkout-view";

it("muestra el resumen con el total de la API y el botón de pagar ese total", async () => {
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />);

  expect(await screen.findByText("Plan Boxeo")).toBeInTheDocument();
  expect(screen.getByText("Acceso por 1 año")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Pagar \$\s160\.000$/ })).toBeInTheDocument();
});

it("muestra el crédito y su motivo cuando la API lo aplica", async () => {
  const checkout = new FakeCheckoutRepository({
    quotes: {
      "pack-completo": {
        ...sampleQuote,
        slug: "pack-completo",
        name: "Pack completo",
        includes: ["boxeo", "calistenia", "running", "gimnasio"],
        priceCop: 240000,
        creditCop: 160000,
        totalCop: 80000,
        creditReason: "Ya pagaste Boxeo",
      },
    },
  });
  renderWithContainer(<CheckoutView productSlug="pack-completo" />, { checkout });

  expect(await screen.findByText("Ya pagaste Boxeo")).toBeInTheDocument();
  expect(screen.getByText("Incluye Boxeo, Calistenia, Running, Gimnasio")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Pagar \$\s80\.000$/ })).toBeInTheDocument();
});

it("explica que el producto no está a la venta y lleva a los planes", async () => {
  renderWithContainer(<CheckoutView productSlug="plan-que-no-existe" />);

  expect(
    await screen.findByText("Este producto no está disponible en este momento."),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ver planes" })).toHaveAttribute("href", "/#deportes");
  expect(screen.queryByRole("button", { name: /Pagar/ })).not.toBeInTheDocument();
});

it("con un error de red deja reintentar", async () => {
  const user = userEvent.setup();
  const checkout = new FakeCheckoutRepository({
    errors: { quote: new AppError("NETWORK_ERROR", 0) },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  // Las consultas reintentan una vez solas ante un error de red (core/providers.tsx).
  expect(
    await screen.findByText("Revisa tu conexión e intenta de nuevo.", {}, { timeout: 3000 }),
  ).toBeInTheDocument();
  const callsBefore = checkout.quoteCalls;
  await user.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(checkout.quoteCalls).toBeGreaterThan(callsBefore);
});

it("con sesión, el formulario arranca con el nombre y el correo del alumno", async () => {
  const checkout = new FakeCheckoutRepository({
    student: { name: "Laura Gómez", email: "laura@correo.com" },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("laura@correo.com");
  expect(screen.getByLabelText("Correo")).toHaveAttribute("readonly");
  expect(screen.getByLabelText("Nombre")).toHaveValue("Laura Gómez");
});

it("si no se pudo saber quién es el alumno, se compra como visitante", async () => {
  const checkout = new FakeCheckoutRepository({
    hasSession: true,
    errors: { sessionStudent: new AppError("RATE_LIMITED", 429) },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("");
  expect(screen.getByLabelText("Correo")).not.toHaveAttribute("readonly");
});

it("sin sesión no pide /me: el visitante no deja un 401 en la consola (#168)", async () => {
  const checkout = new FakeCheckoutRepository();
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("");
  expect(checkout.sessionStudentCalls).toBe(0);
});

it("con sesión, pide /me una vez para llenar el formulario", async () => {
  const checkout = new FakeCheckoutRepository({
    student: { name: "Laura Gómez", email: "laura@correo.com" },
  });
  renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

  expect(await screen.findByLabelText("Correo")).toHaveValue("laura@correo.com");
  expect(checkout.sessionStudentCalls).toBe(1);
});

describe("duraciones (politicas.md DUR-1, PAK-5)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  const plan = {
    ...sampleQuote,
    options: [
      { months: 1, accessDays: 30, priceCop: 25000 },
      { months: 3, accessDays: 90, priceCop: 60000 },
      { months: 12, accessDays: 365, priceCop: 160000 },
    ],
  };

  it("elige otra duración, cotiza esa y paga su total", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ quotes: { "plan-boxeo": plan } });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

    expect(await screen.findByRole("radio", { name: /1 año/ })).toBeChecked();
    expect(screen.queryByText("Acceso por 1 año")).not.toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /3 meses/ }));

    expect(await screen.findByRole("button", { name: /^Pagar \$\s60\.000$/ })).toBeEnabled();
    expect(screen.getByRole("radio", { name: /3 meses/ })).toBeChecked();
    expect(checkout.quotedMonths).toEqual([null, 3]);
    expect(window.location.search).toBe("?meses=3");
  });

  it("con ?meses=N la cotiza de entrada", async () => {
    const checkout = new FakeCheckoutRepository({ quotes: { "plan-boxeo": plan } });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" initialMonths={1} />, { checkout });

    expect(await screen.findByRole("button", { name: /^Pagar \$\s25\.000$/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /1 mes/ })).toBeChecked();
    expect(checkout.quotedMonths[0]).toBe(1);
  });

  it("si la de ?meses=N ya no se vende, cotiza la de por defecto y lo dice", async () => {
    const checkout = new FakeCheckoutRepository({ quotes: { "plan-boxeo": plan } });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" initialMonths={6} />, { checkout });

    expect(
      await screen.findByText("La duración de 6 meses ya no está a la venta. Elige otra."),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^Pagar \$\s160\.000$/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /1 año/ })).toBeChecked();
  });

  it("una sola duración a la venta no se elige: se muestra cuánto dura", async () => {
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />);

    expect(await screen.findByText("Acceso por 1 año")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Duración" })).not.toBeInTheDocument();
  });

  it("si no se pudo cotizar la duración elegida, no deja pagar y ofrece reintentar", async () => {
    const user = userEvent.setup();
    class FailingOnThree extends FakeCheckoutRepository {
      // Una consulta puede reintentar sola una vez (core/providers.tsx): fallan las dos.
      failures = 2;
      override async quote(slug: string, months: number | null = null) {
        if (months === 3 && this.failures-- > 0) throw new AppError("SERVER_ERROR", 500);
        return super.quote(slug, months);
      }
    }
    const checkout = new FailingOnThree({ quotes: { "plan-boxeo": plan } });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

    await user.click(await screen.findByRole("radio", { name: /3 meses/ }));

    expect(
      await screen.findByRole("button", { name: "Precio no disponible" }, { timeout: 3000 }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: /^Pagar \$\s60\.000$/ })).toBeEnabled();
  });

  it("mientras se abre el pago no se cambia la duración", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository({ quotes: { "plan-boxeo": plan } });
    // Un Widget que no termina de abrir: el pago queda «abriéndose».
    const paymentWidget = { open: () => new Promise<void>(() => {}) };
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout, paymentWidget });

    await user.type(await screen.findByLabelText("Nombre"), "Laura Gómez");
    await user.type(screen.getByLabelText("Correo"), "laura@correo.com");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /^Pagar/ }));

    expect(await screen.findByRole("button", { name: /Abriendo el pago/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /3 meses/ })).toBeDisabled();
  });

  it("si no hay ninguna duración a la venta, dice que el producto no está disponible", async () => {
    const checkout = new FakeCheckoutRepository({
      errors: { quote: new AppError("DURATION_UNAVAILABLE", 422) },
    });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

    expect(
      await screen.findByText("Este producto no está disponible en este momento."),
    ).toBeInTheDocument();
  });

  it("avisa cuánto crédito se pierde y cambia a la duración sugerida (PAK-5)", async () => {
    const user = userEvent.setup();
    const pack = {
      ...plan,
      slug: "pack-completo",
      name: "Pack completo",
      months: 1,
      accessDays: 30,
      priceCop: 40000,
      creditCop: 38500,
      totalCop: 1500,
      creditReason: "Lo que te queda de Boxeo",
      creditLostCop: 121500,
      suggestedMonths: 12,
      options: [
        { months: 1, accessDays: 30, priceCop: 40000 },
        { months: 12, accessDays: 365, priceCop: 240000 },
      ],
    };
    const checkout = new FakeCheckoutRepository({
      quotes: {
        "pack-completo": pack,
        "pack-completo:12": {
          ...pack,
          months: 12,
          accessDays: 365,
          priceCop: 240000,
          creditCop: 160000,
          totalCop: 80000,
          creditLostCop: 0,
          suggestedMonths: null,
        },
      },
    });
    renderWithContainer(<CheckoutView productSlug="pack-completo" initialMonths={1} />, {
      checkout,
    });

    expect(
      await screen.findByText(/pierdes \$\s121\.500 de lo que ya pagaste/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cambiar a 1 año" }));

    expect(await screen.findByRole("button", { name: /^Pagar \$\s80\.000$/ })).toBeEnabled();
    expect(screen.queryByText(/pierdes/)).not.toBeInTheDocument();
  });
});

describe("niveles (politicas.md NIV-1, NIV-4)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("un plan se compra en un nivel: arranca en Básico y lo cotiza", async () => {
    const checkout = new FakeCheckoutRepository();
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

    const levels = await screen.findByRole("group", { name: "Nivel" });
    expect(levels).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Básico/ })).toBeChecked();
    expect(screen.getByText("Si ya entrenas: más intensidad.")).toBeInTheDocument();
    expect(checkout.quotedLevels).toEqual([null]);
    expect(window.location.search).toBe("");
  });

  it("elige Intermedio: cotiza ese nivel, lo deja en ?nivel= y crea la orden con él", async () => {
    const user = userEvent.setup();
    const checkout = new FakeCheckoutRepository();
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { checkout });

    await user.click(await screen.findByRole("radio", { name: /^Intermedio/ }));

    expect(await screen.findByRole("radio", { name: /^Intermedio/ })).toBeChecked();
    expect(checkout.quotedLevels).toEqual([null, "intermediate"]);
    expect(window.location.search).toBe("?nivel=intermedio");

    await user.type(screen.getByLabelText("Nombre"), "Laura Gómez");
    await user.type(screen.getByLabelText("Correo"), "laura@correo.com");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /^Pagar/ }));

    await screen.findByText(/Abrimos la ventana de pago/);
    expect(checkout.orders[0]?.level).toBe("intermediate");
  });

  it("con ?nivel= lo cotiza de entrada y muestra el descuento por subir de nivel", async () => {
    const checkout = new FakeCheckoutRepository({
      quotes: {
        "plan-boxeo": sampleQuote,
        "plan-boxeo@intermediate": {
          ...sampleQuote,
          level: "intermediate",
          levelDiscountPct: 20,
          levelDiscountCop: 32000,
          totalCop: 128000,
          hasSession: true,
        },
      },
    });
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" initialLevel="intermediate" />, {
      checkout,
    });

    expect(await screen.findByText("Descuento por subir de nivel (20 %)")).toBeInTheDocument();
    expect(screen.getByText("$ 32.000", { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Intermedio/ })).toBeChecked();
    expect(screen.getByRole("button", { name: /^Pagar \$\s128\.000$/ })).toBeInTheDocument();
    expect(checkout.quotedLevels[0]).toBe("intermediate");
  });

  it("lo que no tiene niveles (acceso directo) no muestra el selector", async () => {
    const checkout = new FakeCheckoutRepository({
      quotes: {
        "acceso-directo": {
          ...sampleQuote,
          slug: "acceso-directo",
          name: "Acceso directo",
          months: null,
          options: [],
          level: null,
        },
      },
    });
    renderWithContainer(<CheckoutView productSlug="acceso-directo" />, { checkout });

    expect(await screen.findByText("Acceso directo")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Nivel" })).not.toBeInTheDocument();
  });

  it("un ?nivel= en lo que no tiene niveles se ignora y se cotiza sin nivel", async () => {
    const checkout = new FakeCheckoutRepository({
      quotes: {
        "acceso-directo": {
          ...sampleQuote,
          slug: "acceso-directo",
          name: "Acceso directo",
          months: null,
          options: [],
          level: null,
        },
      },
    });
    renderWithContainer(<CheckoutView productSlug="acceso-directo" initialLevel="basic" />, {
      checkout,
    });

    expect(await screen.findByRole("button", { name: /^Pagar/ })).toBeEnabled();
    expect(checkout.quotedLevels).toEqual(["basic", null]);
    expect(window.location.search).toBe("");
  });

  it("mientras se abre el pago no se cambia el nivel", async () => {
    const user = userEvent.setup();
    const paymentWidget = { open: () => new Promise<void>(() => {}) };
    renderWithContainer(<CheckoutView productSlug="plan-boxeo" />, { paymentWidget });

    await user.type(await screen.findByLabelText("Nombre"), "Laura Gómez");
    await user.type(screen.getByLabelText("Correo"), "laura@correo.com");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /^Pagar/ }));

    expect(await screen.findByRole("button", { name: /Abriendo el pago/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /^Intermedio/ })).toBeDisabled();
  });
});
