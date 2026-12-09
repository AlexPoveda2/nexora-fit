/**
 * El último instante en que sirve un acceso. `ends_at` (y el `expires_at` que sale de él) es
 * exclusivo: un acceso ajustado hasta el 31 termina el 1 a medianoche de Colombia. Para mostrar
 * «hasta el 31/12» y no «hasta el 1/1», toda fecha de fin de un acceso que vea una persona pasa por
 * aquí antes de `formatDate` (y antes de contar los días que le quedan). Una fecha que no se puede
 * leer se devuelve tal cual (`formatDate` muestra «fecha por confirmar»).
 */
export function lastMoment(endsAt: string): string {
  const ms = Date.parse(endsAt);
  return Number.isNaN(ms) ? endsAt : new Date(ms - 1).toISOString();
}
