// Rutas del editor de planes en el panel (planeación front §2.3).
export const PLANS_PATH = "/admin/planes";
export const planPath = (id: string) => `${PLANS_PATH}/${encodeURIComponent(id)}`;
