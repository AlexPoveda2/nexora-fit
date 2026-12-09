// Rutas de los planes personalizados en el panel.
export const CUSTOM_PLANS_PATH = "/admin/personalizados";
export const NEW_CUSTOM_PLAN_PATH = "/admin/personalizados/nuevo";
export const customPlanPath = (id: string) => `${CUSTOM_PLANS_PATH}/${encodeURIComponent(id)}`;
