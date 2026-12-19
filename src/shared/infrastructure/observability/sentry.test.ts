import type { Breadcrumb, ErrorEvent } from "@sentry/browser";

import { AppError } from "@/shared/domain/errors";

import {
  beforeSend,
  DATA_COLLECTION,
  scrubBreadcrumb,
  scrubEvent,
  scrubUrl,
  sentryIngestOrigin,
} from "./sentry";

it("quita la query y el fragmento de una URL", () => {
  expect(scrubUrl("https://nexorafit.com/acceder?token=abc#x")).toBe(
    "https://nexorafit.com/acceder",
  );
  expect(scrubUrl("/admin/login?token=abc")).toBe("/admin/login");
  expect(scrubUrl("/mis-planes")).toBe("/mis-planes");
});

it("el evento no lleva cuerpo, cookies, encabezados (salvo User-Agent), query ni usuario", () => {
  const event = scrubEvent({
    type: undefined,
    request: {
      url: "https://nexorafit.com/acceder?token=secreto",
      method: "GET",
      query_string: "token=secreto",
      cookies: { nxf_session: "s" },
      headers: {
        Cookie: "nxf_session=s",
        Referer: "https://nexorafit.com/?token=secreto",
        "user-agent": "Mozilla/5.0 (Linux; Android 14)",
      },
      data: { code: "NXF-7KQ4-P9MX" },
    },
    user: { ip_address: "1.2.3.4", email: "alumno@correo.com" },
    transaction: "/acceder?token=secreto",
  } as ErrorEvent);

  expect(event.request).toEqual({
    url: "https://nexorafit.com/acceder",
    method: "GET",
    headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14)" },
  });
  expect(event.user).toBeUndefined();
  expect(event.transaction).toBe("/acceder");
  expect(JSON.stringify(event)).not.toMatch(/secreto|NXF-|nxf_session|alumno@/);
});

it("filtra también las migas que vienen dentro del evento", () => {
  const event = scrubEvent({
    type: undefined,
    breadcrumbs: [
      { category: "console", message: "NXF-7KQ4-P9MX" },
      { category: "navigation", data: { from: "/", to: "/acceder?token=secreto" } },
    ],
  } as ErrorEvent);

  expect(event.breadcrumbs).toEqual([
    { category: "navigation", data: { from: "/", to: "/acceder" } },
  ]);
});

it("descarta las migas de consola y de campos de texto", () => {
  expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
  expect(scrubBreadcrumb({ category: "ui.input", message: "input#code" })).toBeNull();
});

it("quita la query de las URLs de las migas de navegación, fetch y xhr", () => {
  const crumbs: Breadcrumb[] = [
    { category: "navigation", data: { from: "/acceder?token=a", to: "/mis-planes#x" } },
    {
      category: "fetch",
      data: { url: "/api/v1/checkout/order?reference=NXF-ABC234", method: "GET" },
    },
    { category: "xhr", data: { url: "https://video.bunnycdn.com/tusupload?sig=1" } },
  ];

  expect(crumbs.map(scrubBreadcrumb)).toEqual([
    { category: "navigation", data: { from: "/acceder", to: "/mis-planes" } },
    { category: "fetch", data: { url: "/api/v1/checkout/order", method: "GET" } },
    { category: "xhr", data: { url: "https://video.bunnycdn.com/tusupload" } },
  ]);
});

it("quita la query de las URLs dentro del mensaje de una miga", () => {
  const crumb = scrubBreadcrumb({
    category: "ui.click",
    message: "abrió https://nexorafit.com/acceder?token=abc y /admin/login?token=def",
  });

  expect(crumb?.message).toBe("abrió https://nexorafit.com/acceder y /admin/login");
});

it("el origen de ingesta sale del DSN, sin la llave", () => {
  expect(sentryIngestOrigin("https://llave@o1.ingest.us.sentry.io/2")).toBe(
    "https://o1.ingest.us.sentry.io",
  );
  expect(sentryIngestOrigin(undefined)).toBeUndefined();
  expect(sentryIngestOrigin("no es url")).toBeUndefined();
});

it("el SDK no recoge usuario, cookies, cuerpos, query ni variables locales", () => {
  // sendDefaultPii ya no restringe nada en el SDK 11: los valores por defecto lo recogen todo.
  expect(DATA_COLLECTION).toMatchObject({
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["User-Agent"] }, response: false },
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  });
});

it("quita la query de los mensajes de error y de los archivos de los marcos", () => {
  const event = scrubEvent({
    type: undefined,
    message: "falló https://nexorafit.com/acceder?token=secreto",
    exception: {
      values: [
        {
          type: "Error",
          value: "no cargó /admin/login?token=secreto",
          stacktrace: {
            frames: [
              {
                filename: "https://nexorafit.com/acceder?token=secreto",
                abs_path: "https://nexorafit.com/acceder?token=secreto#x",
              },
            ],
          },
        },
      ],
    },
  } as ErrorEvent);

  expect(event.message).toBe("falló https://nexorafit.com/acceder");
  expect(event.exception?.values?.[0]?.value).toBe("no cargó /admin/login");
  expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual({
    filename: "https://nexorafit.com/acceder",
    abs_path: "https://nexorafit.com/acceder",
  });
});

it("no manda los AppError, ni siquiera los que llegan sin atrapar (#204); el resto sale limpio", () => {
  const event = (): ErrorEvent => ({
    type: undefined,
    request: { url: "https://nexorafit.com/acceder?token=abc", cookies: { nxf: "x" } },
  });
  const apiError = new AppError("NOTHING_TO_AUTHORIZE", 409, "Texto de la API");

  expect(beforeSend(event(), { originalException: apiError })).toBeNull();
  const sent = beforeSend(event(), { originalException: new TypeError("x") });
  expect(sent?.request).toEqual({ url: "https://nexorafit.com/acceder" });
  expect(beforeSend(event())).not.toBeNull();
});
