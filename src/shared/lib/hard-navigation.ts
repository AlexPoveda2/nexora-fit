// Navegación completa del navegador (no la del router de Next): al salir de una sesión no queda
// nada en memoria, ni la caché de TanStack Query ni el Router Cache de Next con las páginas
// privadas. Vive aparte para que las pruebas la simulen (jsdom no navega).

/** Va a `path` recargando la página; con `replace`, la página actual sale del historial. */
export function hardNavigate(path: string, { replace = false }: { replace?: boolean } = {}) {
  if (replace) window.location.replace(path);
  else window.location.assign(path);
}
