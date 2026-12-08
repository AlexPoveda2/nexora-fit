import { act, render, screen } from "@testing-library/react";

import type { CaptchaCallbacks, CaptchaProvider } from "@/shared/domain/ports";
import { FAKE_CAPTCHA_TOKEN, FakeCaptchaProvider } from "@/test/fakes/fake-captcha-provider";

import { Captcha } from "./captcha";

/** Proveedor que deja disparar los callbacks desde la prueba. */
class ControlledCaptcha implements CaptchaProvider {
  callbacks?: CaptchaCallbacks;

  render(_container: HTMLElement, _options: unknown, callbacks: CaptchaCallbacks) {
    this.callbacks = callbacks;
    return () => {};
  }
}

it("entrega el token del captcha al formulario", () => {
  const onTokenChange = jest.fn();
  const provider = new FakeCaptchaProvider();

  render(<Captcha provider={provider} onTokenChange={onTokenChange} />);

  expect(onTokenChange).toHaveBeenCalledWith(FAKE_CAPTCHA_TOKEN);
  expect(provider.renders).toEqual([{ theme: "light" }]);
});

it("limpia el token cuando vence", () => {
  const onTokenChange = jest.fn();
  const provider = new ControlledCaptcha();
  render(<Captcha provider={provider} onTokenChange={onTokenChange} />);

  provider.callbacks?.onToken("token-1");
  provider.callbacks?.onExpire();

  expect(onTokenChange.mock.calls).toEqual([["token-1"], [null]]);
});

it("explica el problema si el captcha no carga, y lo quita cuando llega un token", () => {
  const onTokenChange = jest.fn();
  const provider = new ControlledCaptcha();
  render(<Captcha provider={provider} onTokenChange={onTokenChange} />);

  act(() => provider.callbacks?.onError());
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No pudimos completar la verificación de seguridad",
  );
  expect(onTokenChange).toHaveBeenLastCalledWith(null);

  act(() => provider.callbacks?.onToken("token-2"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("no vuelve a dibujar el desafío cuando el padre cambia el callback, y lo quita al desmontar", () => {
  const provider = new FakeCaptchaProvider();
  const { rerender, unmount } = render(
    <Captcha provider={provider} theme="dark" onTokenChange={() => {}} />,
  );

  rerender(<Captcha provider={provider} theme="dark" onTokenChange={() => {}} />);
  expect(provider.renders).toEqual([{ theme: "dark" }]);

  unmount();
  expect(provider.removed).toBe(1);
});

it("al cambiar el captcha por uno nuevo, el formulario deja de tener el token gastado", () => {
  const onTokenChange = jest.fn();
  const provider = new ControlledCaptcha();
  const { rerender } = render(
    <Captcha key={1} provider={provider} onTokenChange={onTokenChange} />,
  );
  act(() => provider.callbacks?.onToken("token-gastado"));

  rerender(<Captcha key={2} provider={provider} onTokenChange={onTokenChange} />);

  expect(onTokenChange).toHaveBeenLastCalledWith(null);
});
