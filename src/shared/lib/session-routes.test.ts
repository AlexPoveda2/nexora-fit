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

describe("loginRedirectFor en el panel", () => {
  it("manda /admin/** a /admin/login si falta nxf_admin", () => {
    expect(loginRedirectFor("/admin", noCookies)).toBe("/admin/login");
    expect(loginRedirectFor("/admin/videos/BOX-GOL-001", noCookies)).toBe("/admin/login");
  });

  it("deja crear o recuperar la contraseña sin sesión", () => {
    expect(loginRedirectFor("/admin/contrasena", noCookies)).toBeNull();
    expect(loginRedirectFor("/admin/contrasenax", noCookies)).toBe("/admin/login");
  });

  it("no redirige el login del panel ni con la cookie", () => {
    expect(loginRedirectFor("/admin/login", noCookies)).toBeNull();
    expect(loginRedirectFor("/admin", withCookie("nxf_admin"))).toBeNull();
  });

  it("la cookie del alumno no abre el panel, ni la del panel el área del alumno", () => {
    expect(loginRedirectFor("/admin", withCookie("nxf_session"))).toBe("/admin/login");
    expect(loginRedirectFor("/mis-planes", withCookie("nxf_admin"))).toBe("/acceder");
  });
});

describe("loginPathFor", () => {
  it("en el panel, un 401 va al login del panel", () => {
    expect(loginPathFor("/admin")).toBe("/admin/login");
    expect(loginPathFor("/admin/videos")).toBe("/admin/login");
    expect(loginPathFor("/admin/login")).toBe("/admin/login");
  });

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
