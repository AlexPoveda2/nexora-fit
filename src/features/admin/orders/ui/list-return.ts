import { ORDERS_PATH } from "./paths";

// La lista de órdenes como la dejó la persona (filtros, búsqueda y página), para que «‹ Ventas» en
// el detalle vuelva a ella. Solo en memoria de la pestaña: no va a ningún almacenamiento.
let listHref = ORDERS_PATH;

export const rememberOrdersListHref = (href: string) => {
  listHref = href;
};

export const ordersListHref = () => listHref;
