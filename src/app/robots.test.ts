import type { MetadataRoute } from "next";

// env.ts lee process.env una sola vez al importarse, así que cada caso reimporta el módulo
// con jest.isolateModules después de fijar la variable (si no, el segundo test vería el
// valor cacheado del primero).
function setOrDelete(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

function robotsWith(indexable: string | undefined): MetadataRoute.Robots {
  const originalValue = process.env.NEXT_PUBLIC_INDEXABLE;
  const originalSite = process.env.NEXT_PUBLIC_SITE_URL;
  // Asignar undefined a process.env guarda la cadena "undefined": se borra.
  setOrDelete("NEXT_PUBLIC_INDEXABLE", indexable);
  process.env.NEXT_PUBLIC_SITE_URL = "https://nexorafit.com";

  let result!: MetadataRoute.Robots;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- necesario para forzar la reimportación
    result = require("./robots").default();
  });

  setOrDelete("NEXT_PUBLIC_INDEXABLE", originalValue);
  setOrDelete("NEXT_PUBLIC_SITE_URL", originalSite);
  return result;
}

describe("robots", () => {
  it("bloquea todo el sitio mientras NEXT_PUBLIC_INDEXABLE no sea 'true'", () => {
    expect(robotsWith(undefined)).toEqual({
      rules: { userAgent: "*", disallow: "/" },
    });
  });

  it("al lanzar deja indexar lo público y anuncia el sitemap", () => {
    expect(robotsWith("true")).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/mis-planes", "/api/"] },
      sitemap: "https://nexorafit.com/sitemap.xml",
    });
  });
});
