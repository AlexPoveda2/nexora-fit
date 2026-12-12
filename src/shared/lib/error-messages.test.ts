import { AppError } from "@/shared/domain/errors";

import { errorMessage } from "./error-messages";

it("traduce un código conocido de la API", () => {
  expect(errorMessage(new AppError("INVALID_CODE", 404))).toBe(
    "Ese código no existe. Revisa que esté bien escrito.",
  );
});

it("arma el mensaje de UNKNOWN_VIDEO_IDS con details.video_ids, la forma del contrato", () => {
  const error = new AppError("UNKNOWN_VIDEO_IDS", 422, "Hay videos que no existen.", {
    video_ids: ["BOX-GOL-098", "BOX-GOL-099"],
  });

  expect(errorMessage(error)).toBe(
    "Estos videos no existen en la biblioteca: BOX-GOL-098, BOX-GOL-099.",
  );
});

it("acepta también details como arreglo de IDs", () => {
  const error = new AppError("UNKNOWN_VIDEO_IDS", 422, undefined, ["BOX-001", "BOX-002"]);

  expect(errorMessage(error)).toBe("Estos videos no existen en la biblioteca: BOX-001, BOX-002.");
});

it("no deja la lista vacía en el texto si UNKNOWN_VIDEO_IDS llega sin IDs", () => {
  expect(errorMessage(new AppError("UNKNOWN_VIDEO_IDS", 422))).toBe(
    "Uno o más videos no existen en la biblioteca.",
  );
});

it("usa el mensaje por defecto para un código que no está en la tabla", () => {
  expect(errorMessage(new AppError("ALGO_RARO", 500))).toBe("Algo salió mal. Intenta de nuevo.");
});

it("usa el mensaje por defecto si no es un AppError", () => {
  expect(errorMessage(new Error("boom"))).toBe("Algo salió mal. Intenta de nuevo.");
  expect(errorMessage("boom")).toBe("Algo salió mal. Intenta de nuevo.");
});

it("explica que no se pudo abrir el pago si el Widget no cargó", () => {
  expect(errorMessage(new AppError("PAYMENT_WIDGET_UNAVAILABLE", 0))).toBe(
    "No pudimos abrir el pago. Revisa tu conexión e intenta de nuevo.",
  );
});

it("si no se puede abrir la sesión desde el resultado del pago, remite al código de acceso", () => {
  expect(errorMessage(new AppError("CHECKOUT_SESSION_NOT_ALLOWED", 409))).toBe(
    "No pudimos abrir tu sesión desde aquí. Entra con tu código de acceso.",
  );
});

it("explica la forma del código cuando lo escrito no puede ser uno", () => {
  expect(errorMessage(new AppError("INVALID_CODE_FORMAT", 422))).toBe(
    "El código tiene la forma NXF-XXXX-XXXX. Revisa que esté completo y bien escrito.",
  );
});

it("dice dónde está el código cuando se escribe la referencia de la orden", () => {
  expect(errorMessage(new AppError("ORDER_REFERENCE_NOT_CODE", 422))).toBe(
    "Esa es la referencia de tu orden, no tu código. El código tiene la forma NXF-XXXX-XXXX y está en el correo «Tu acceso a Nexora Fit».",
  );
});
