/** Rutas del panel a las que lleva el inicio (planeación front §2.3). */
export const ORDERS_PATH = "/admin/ordenes";
export const orderPath = (id: string) => `${ORDERS_PATH}/${id}`;
export const DIRECT_ACCESS_PATH = "/admin/acceso-directo";
/** La bandeja «Por autorizar», arriba de /admin/personalizados (politicas.md `ADM-5`). */
export const AWAITING_AUTHORIZATION_PATH = "/admin/personalizados#por-autorizar";
