import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import RootLayoutError from "./global-error";

const reportError = jest.fn();
jest.mock("@/shared/infrastructure/observability/report-error", () => ({
  reportError: (e: unknown) => reportError(e),
}));

it("reporta el error del layout raíz y deja reintentar", async () => {
  const user = userEvent.setup();
  const reset = jest.fn();
  // <html> dentro del contenedor de prueba: React avisa por consola y el componente loguea.
  jest.spyOn(console, "error").mockImplementation(() => {});
  const error = new Error("falló el layout");

  render(<RootLayoutError error={error} reset={reset} />);

  expect(reportError).toHaveBeenCalledWith(error);
  expect(screen.getByRole("alert")).toHaveTextContent("Algo salió mal. Intenta de nuevo.");
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(reset).toHaveBeenCalledTimes(1);
});
