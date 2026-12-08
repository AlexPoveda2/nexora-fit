import { AppError } from "@/shared/domain/errors";

import { isSessionEnded, loginPathFor, loginRedirectFor } from "./session-routes";

const noCookies = () => false;
const withCookie = (name: string) => (cookie: string) => cookie === name;

describe("loginRedirectFor", () => {
  it("manda /mis-planes y lo que cuelga de ahí a /acceder si falta nxf_session", () => {
    expect(loginRedirectFor("/mis-planes", noCookies)).toBe("/acceder");
    expect(loginRedirectFor("/mis-planes/boxeo/tecnicas", noCookies)).toBe("/acceder");
  });

  it("deja pasar si existe la cookie (la valida la API, no el middleware)", () => {
    expect(loginRedirectFor("/mis-planes", withCookie("nxf_session"))).toBeNull();
  });

  it("no toca las páginas públicas ni rutas que solo empiezan igual", () => {
    expect(loginRedirectFor("/", noCookies)).toBeNull();
    expect(loginRedirectFor("/acceder", noCookies)).toBeNull();
    expect(loginRedirectFor("/mis-planesx", noCookies)).toBeNull();
  });
});

describe("loginPathFor", () => {
  it("el área del alumno, y cualquier otra página, van a /acceder", () => {
    expect(loginPathFor("/mis-planes/boxeo")).toBe("/acceder");
    expect(loginPathFor("/pago/resultado")).toBe("/acceder");
  });
});

describe("isSessionEnded", () => {
  it("solo el 401 UNAUTHENTICATED cierra la sesión", () => {
    expect(isSessionEnded(new AppError("UNAUTHENTICATED", 401))).toBe(true);
  });

  it("no los 401 de un intento de entrar, ni otros errores", () => {
    expect(isSessionEnded(new AppError("INVALID_CODE", 401))).toBe(false);
    expect(isSessionEnded(new AppError("INVALID_TOKEN", 401))).toBe(false);
    expect(isSessionEnded(new AppError("NO_ACCESS", 403))).toBe(false);
    expect(isSessionEnded(new Error("UNAUTHENTICATED"))).toBe(false);
  });
});
