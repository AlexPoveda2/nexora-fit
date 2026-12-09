// Marca, en esta pestaña, que la orden se pagó con el correo de la sesión abierta (el del checkout
// con el correo fijo). /pago/resultado la lee para mandar a «Mis planes»: la orden no trae el
// correo, y otra sesión en el navegador no significa que la compra sea de ella. `sessionStorage`
// sobrevive a la redirección de Wompi en la misma pestaña.

const KEY = "nxf-compra-con-sesion";

export function rememberSessionPurchase(reference: string): void {
  try {
    sessionStorage.setItem(KEY, reference);
  } catch {
    // Sin almacenamiento (modo privado estricto): el resultado ofrece entrar con el código.
  }
}

export function isSessionPurchase(reference: string): boolean {
  try {
    return typeof window !== "undefined" && sessionStorage.getItem(KEY) === reference;
  } catch {
    return false;
  }
}
