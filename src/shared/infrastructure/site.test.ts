// env.ts y site.ts leen process.env al importarse: cada caso los reimporta con
// jest.isolateModules después de fijar las variables.
type Vars = Record<string, string | undefined>;

function loadSite(vars: Vars): typeof import("./site") {
  const original: Vars = {};
  for (const key of Object.keys(vars)) {
    original[key] = process.env[key];
    if (vars[key] === undefined) delete process.env[key];
    else process.env[key] = vars[key];
  }
  try {
    let site!: typeof import("./site");
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- reimportación forzada
      site = require("./site");
    });
    return site;
  } finally {
    for (const key of Object.keys(original)) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  }
}

const none = {
  NEXT_PUBLIC_SITE_URL: undefined,
  RENDER_EXTERNAL_URL: undefined,
  NEXT_PUBLIC_INDEXABLE: undefined,
};

it("usa NEXT_PUBLIC_SITE_URL; sin ella, la URL de Render; en local, localhost", () => {
  expect(loadSite({ ...none, NEXT_PUBLIC_SITE_URL: "https://nexorafit.com" }).siteUrl.href).toBe(
    "https://nexorafit.com/",
  );
  expect(
    loadSite({ ...none, RENDER_EXTERNAL_URL: "https://nexora-fit-dev.onrender.com" }).siteUrl.href,
  ).toBe("https://nexora-fit-dev.onrender.com/");
  expect(loadSite(none).siteUrl.href).toBe("http://localhost:3000/");
});

it("se queda solo con el origen y exige http(s)", () => {
  expect(
    loadSite({ ...none, NEXT_PUBLIC_SITE_URL: "https://nexorafit.com/es/" }).siteUrl.href,
  ).toBe("https://nexorafit.com/");
  expect(() => loadSite({ ...none, NEXT_PUBLIC_SITE_URL: "ftp://nexorafit.com" })).toThrow();
});

it("no deja indexar sin el dominio público", () => {
  expect(() => loadSite({ ...none, NEXT_PUBLIC_INDEXABLE: "true" })).toThrow(
    /NEXT_PUBLIC_SITE_URL/,
  );
  const site = loadSite({
    ...none,
    NEXT_PUBLIC_INDEXABLE: "true",
    NEXT_PUBLIC_SITE_URL: "https://nexorafit.com",
  });
  expect(site.indexable).toBe(true);
});
