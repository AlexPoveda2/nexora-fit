/** @jest-environment node */

// env.ts valida process.env al importarse: cada caso fija las variables y lo reimporta.
function loadEnv(vars: Record<string, string | undefined>) {
  const original = { ...process.env };
  const values: Record<string, string | undefined> = {
    API_URL: "http://localhost:8000",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    FRONT_PROXY_SECRET: undefined,
    RENDER: undefined,
    ...vars,
  };
  // process.env convierte undefined en "undefined": las variables sin valor se borran.
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    let env: unknown;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- necesario para reimportar
      env = require("./env").env;
    });
    return env as { FRONT_PROXY_SECRET?: string };
  } finally {
    process.env = original;
  }
}

const SECRET = "x".repeat(32);

describe("FRONT_PROXY_SECRET", () => {
  it("es opcional en local", () => {
    expect(loadEnv({}).FRONT_PROXY_SECRET).toBeUndefined();
    expect(loadEnv({ FRONT_PROXY_SECRET: "" }).FRONT_PROXY_SECRET).toBeUndefined();
  });

  it("es obligatorio en Render", () => {
    expect(() => loadEnv({ RENDER: "true" })).toThrow(/FRONT_PROXY_SECRET/);
    expect(loadEnv({ RENDER: "true", FRONT_PROXY_SECRET: SECRET }).FRONT_PROXY_SECRET).toBe(SECRET);
  });

  it("rechaza un secreto corto", () => {
    expect(() => loadEnv({ FRONT_PROXY_SECRET: "corto" })).toThrow(/32 caracteres/);
  });
});
