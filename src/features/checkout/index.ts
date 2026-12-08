// API pública de checkout. La página /checkout/[producto] monta CheckoutView y /pago/resultado
// monta PaymentResult; el Widget de pago lo carga PaymentWidgetScript desde core (es quien conoce
// el proveedor concreto).
export { CheckoutView } from "./ui/checkout-view";
export { PaymentResult } from "./ui/payment-result";
