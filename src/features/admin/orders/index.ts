// API pública de admin/orders: lista y detalle de /admin/ordenes. El inicio del panel enlaza a la
// lista ya filtrada con ordersPathWith; el detalle del alumno muestra sus órdenes con la misma
// insignia de estado.
export { isOrderStatus } from "./domain/order";
export { OrderDetailView } from "./ui/order-detail-view";
export { OrderStatusBadge } from "./ui/order-status-badge";
export { OrdersList } from "./ui/orders-list";
export { orderPath, ordersPathWith } from "./ui/paths";
