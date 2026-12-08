// API pública de checkout. La página /checkout/[producto] monta CheckoutView; el Widget de pago
// lo carga PaymentWidgetScript desde core (es quien conoce el proveedor concreto).
export { CheckoutView } from "./ui/checkout-view";
