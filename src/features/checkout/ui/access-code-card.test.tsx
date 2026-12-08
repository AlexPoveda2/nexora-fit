import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AccessCodeCard } from "./access-code-card";

const CODE = "NXF-7KQ4-P9DM";

afterEach(() => jest.restoreAllMocks());

it("muestra el código y lo copia al portapapeles", async () => {
  const user = userEvent.setup();
  render(<AccessCodeCard code={CODE} />);

  expect(screen.getByText(CODE)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Copiar" }));

  expect(await navigator.clipboard.readText()).toBe(CODE);
  expect(await screen.findByRole("button", { name: "Copiado" })).toBeInTheDocument();
  expect(screen.getByText("Código copiado")).toBeInTheDocument();
});

it("«Copiado» vuelve a «Copiar» a los 2 s", async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<AccessCodeCard code={CODE} />);

    await user.click(screen.getByRole("button", { name: "Copiar" }));
    expect(await screen.findByRole("button", { name: "Copiado" })).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(2_000));
    expect(screen.getByRole("button", { name: "Copiar" })).toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

it("copiar otra vez reinicia los 2 s de «Copiado»", async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    // Copia que termina en el siguiente microtask, para controlar cuándo acaba la segunda.
    jest.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<AccessCodeCard code={CODE} />);

    await user.click(screen.getByRole("button", { name: "Copiar" }));
    await screen.findByRole("button", { name: "Copiado" });
    act(() => jest.advanceTimersByTime(1_500));
    await user.click(screen.getByRole("button", { name: "Copiado" }));
    await act(() => jest.advanceTimersByTimeAsync(0)); // termina la segunda copia (asíncrona)
    act(() => jest.advanceTimersByTime(1_000));

    expect(screen.getByRole("button", { name: "Copiado" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1_000));
    expect(screen.getByRole("button", { name: "Copiar" })).toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

it("si no se puede copiar, explica cómo hacerlo a mano", async () => {
  const user = userEvent.setup();
  jest.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("sin permiso"));
  render(<AccessCodeCard code={CODE} />);

  await user.click(screen.getByRole("button", { name: "Copiar" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No pudimos copiarlo. Toca el código para seleccionarlo y cópialo a mano.",
  );
});

it("el código no va a la consola ni al almacenamiento del navegador", async () => {
  const user = userEvent.setup();
  const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
    jest.spyOn(console, method),
  );
  jest.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("sin permiso"));
  render(<AccessCodeCard code={CODE} />);

  await user.click(screen.getByRole("button", { name: "Copiar" }));
  await user.click(screen.getByRole("button", { name: "Copiar" }));

  for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});

it("muestra la acción principal que le pasen debajo de «Copiar»", () => {
  render(<AccessCodeCard code={CODE} action={<button type="button">Entrar a mi plan</button>} />);

  expect(screen.getByRole("button", { name: "Entrar a mi plan" })).toBeInTheDocument();
});
