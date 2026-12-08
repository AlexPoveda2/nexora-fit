// Radix Select usa APIs de puntero y scroll que jsdom no trae.
export function stubPointerApis() {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
}
