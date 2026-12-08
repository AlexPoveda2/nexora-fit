/** @jest-environment node */
import { NextRequest } from "next/server";

import { SESSION_GUARDS } from "@/shared/lib/session-routes";

import { config, middleware } from "./middleware";

function request(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost:3110${path}`, { headers });
}

it("sin nxf_session, /mis-planes/** redirige a /acceder sin la consulta", () => {
  const response = middleware(request("/mis-planes/boxeo?nivel=2"));

  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("http://localhost:3110/acceder");
});

it("con nxf_session deja pasar (si está revocada, lo dice el 401 de la API)", () => {
  const response = middleware(request("/mis-planes", { cookie: "nxf_session=abc" }));

  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("x-middleware-next")).toBe("1");
});

it("sin nxf_admin, /admin/** redirige a /admin/login, pero el login no se redirige", () => {
  expect(middleware(request("/admin/videos")).headers.get("location")).toBe(
    "http://localhost:3110/admin/login",
  );
  expect(middleware(request("/admin/login?token=abc")).headers.get("location")).toBeNull();
  expect(
    middleware(request("/admin", { cookie: "nxf_admin=abc" })).headers.get("location"),
  ).toBeNull();
});

it("en /api/v1 no exige sesión y reescribe los encabezados de la IP (client-ip.test.ts)", () => {
  const response = middleware(request("/api/v1/me", { "x-nexora-client-ip": "1.2.3.4" }));

  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("x-middleware-next")).toBe("1");
  // El valor que manda el navegador se descarta (sin secreto configurado no se agrega otro).
  expect(response.headers.get("x-middleware-override-headers")).not.toBeNull();
  expect(response.headers.get("x-middleware-request-x-nexora-client-ip")).toBeNull();
});

it("el matcher cubre cada ruta protegida de SESSION_GUARDS, con y sin subrutas", () => {
  for (const { prefix } of SESSION_GUARDS) expect(config.matcher).toContain(`${prefix}/:path*`);
});
