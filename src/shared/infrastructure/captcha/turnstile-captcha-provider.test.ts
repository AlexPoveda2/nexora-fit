import { TurnstileCaptchaProvider } from "./turnstile-captcha-provider";

type RenderOptions = Record<string, unknown> & {
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
};

function fakeTurnstile() {
  const rendered: RenderOptions[] = [];
  return {
    rendered,
    render: jest.fn((_container: HTMLElement, options: RenderOptions) => {
      rendered.push(options);
      return `widget-${rendered.length}`;
    }),
    remove: jest.fn(),
  };
}

function callbacks() {
  return { onToken: jest.fn(), onExpire: jest.fn(), onError: jest.fn() };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function turnstileScripts() {
  return document.head.querySelectorAll<HTMLScriptElement>(
    'script[src^="https://challenges.cloudflare.com/turnstile/"]',
  );
}

afterEach(() => {
  delete window.turnstile;
  turnstileScripts().forEach((script) => script.remove());
});

it("dibuja el captcha con la llave del sitio, en español, a todo el ancho y con el tema pedido", async () => {
  const turnstile = fakeTurnstile();
  window.turnstile = turnstile as unknown as Window["turnstile"];
  const container = document.createElement("div");

  new TurnstileCaptchaProvider("1x00000000000000000000AA").render(
    container,
    { theme: "light" },
    callbacks(),
  );
  await flush();

  expect(turnstile.render).toHaveBeenCalledWith(
    container,
    expect.objectContaining({
      sitekey: "1x00000000000000000000AA",
      theme: "light",
      size: "flexible",
      language: "es",
    }),
  );
});

it("avisa el token, el vencimiento y los errores de Turnstile", async () => {
  const turnstile = fakeTurnstile();
  window.turnstile = turnstile as unknown as Window["turnstile"];
  const cb = callbacks();

  new TurnstileCaptchaProvider("llave").render(
    document.createElement("div"),
    { theme: "dark" },
    cb,
  );
  await flush();
  const options = turnstile.rendered[0]!;
  options.callback("XXXX.DUMMY.TOKEN.XXXX");
  options["expired-callback"]();
  options["error-callback"]();

  expect(cb.onToken).toHaveBeenCalledWith("XXXX.DUMMY.TOKEN.XXXX");
  expect(cb.onExpire).toHaveBeenCalledTimes(1);
  expect(cb.onError).toHaveBeenCalledTimes(1);
});

it("quita el widget al desmontar y no lo dibuja si se desmontó antes de cargar", async () => {
  const turnstile = fakeTurnstile();
  window.turnstile = turnstile as unknown as Window["turnstile"];
  const provider = new TurnstileCaptchaProvider("llave");

  const remove = provider.render(document.createElement("div"), { theme: "light" }, callbacks());
  await flush();
  remove();
  expect(turnstile.remove).toHaveBeenCalledWith("widget-1");

  const removeEarly = provider.render(
    document.createElement("div"),
    { theme: "light" },
    callbacks(),
  );
  removeEarly();
  await flush();
  expect(turnstile.render).toHaveBeenCalledTimes(1);
});

it("carga el script de Cloudflare una sola vez, aunque se dibujen dos captchas", async () => {
  const provider = new TurnstileCaptchaProvider("llave");
  provider.render(document.createElement("div"), { theme: "light" }, callbacks());
  provider.render(document.createElement("div"), { theme: "light" }, callbacks());

  const scripts = turnstileScripts();
  expect(scripts).toHaveLength(1);
  const script = scripts[0]!;
  expect(script.src).toBe("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");

  const turnstile = fakeTurnstile();
  window.turnstile = turnstile as unknown as Window["turnstile"];
  script.dispatchEvent(new Event("load"));
  await flush();
  expect(turnstile.render).toHaveBeenCalledTimes(2);
});

it("no agrega un segundo script si otro proveedor ya lo está cargando", () => {
  new TurnstileCaptchaProvider("llave").render(
    document.createElement("div"),
    { theme: "light" },
    callbacks(),
  );
  new TurnstileCaptchaProvider("llave").render(
    document.createElement("div"),
    { theme: "light" },
    callbacks(),
  );

  expect(turnstileScripts()).toHaveLength(1);
});

it("si el script carga pero no es Turnstile, avisa el error y el siguiente intento lo vuelve a pedir", async () => {
  const provider = new TurnstileCaptchaProvider("llave");
  const cb = callbacks();

  provider.render(document.createElement("div"), { theme: "light" }, cb);
  turnstileScripts()[0]!.dispatchEvent(new Event("load"));
  await flush();

  expect(cb.onError).toHaveBeenCalledTimes(1);
  expect(turnstileScripts()).toHaveLength(0);
  provider.render(document.createElement("div"), { theme: "light" }, callbacks());
  expect(turnstileScripts()).toHaveLength(1);
});

it("si el script no carga, avisa el error y el siguiente intento lo vuelve a pedir", async () => {
  const provider = new TurnstileCaptchaProvider("llave");
  const cb = callbacks();

  provider.render(document.createElement("div"), { theme: "light" }, cb);
  turnstileScripts()[0]!.dispatchEvent(new Event("error"));
  await flush();

  expect(cb.onError).toHaveBeenCalledTimes(1);
  expect(turnstileScripts()).toHaveLength(0);

  provider.render(document.createElement("div"), { theme: "light" }, callbacks());
  expect(turnstileScripts()).toHaveLength(1);
});
