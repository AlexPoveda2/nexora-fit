import {
  Clapperboard,
  Ellipsis,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  MessageCircle,
  Receipt,
  Sparkles,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";

import { ADMIN_HOME_PATH } from "@/shared/lib/session-routes";

export type AdminNavItem = { href: string; label: string; icon: LucideIcon };

/**
 * Los 4 destinos fijos de la navegación inferior en celular (spec AdminShell); el quinto es «Más».
 * Rutas de la planeación front §2.3: cada pantalla llega con su historia.
 */
export const PRIMARY_NAV: readonly AdminNavItem[] = [
  { href: ADMIN_HOME_PATH, label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/ordenes", label: "Ventas", icon: Receipt },
  { href: "/admin/alumnos", label: "Alumnos", icon: Users },
  { href: "/admin/videos", label: "Videos", icon: Clapperboard },
];

/** Lo que va en «Más» en celular; en escritorio, en la barra lateral después de los fijos. */
export const MORE_NAV: readonly AdminNavItem[] = [
  { href: "/admin/planes", label: "Planes", icon: ListChecks },
  { href: "/admin/personalizados", label: "Personalizados", icon: Sparkles },
  { href: "/admin/productos", label: "Productos", icon: Tag },
  { href: "/admin/acceso-directo", label: "Acceso directo", icon: MessageCircle },
  // Cambiar la contraseña del panel (`ADM-3`).
  { href: "/admin/cuenta", label: "Mi cuenta", icon: KeyRound },
];

export const MORE_ICON = Ellipsis;

/** El destino está activo en su ruta y en las que cuelgan de ella; «Dashboard» solo en `/admin`. */
export function isActive(href: string, pathname: string): boolean {
  if (href === ADMIN_HOME_PATH) return pathname === ADMIN_HOME_PATH;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Título de la barra superior en celular: la sección donde se está. */
export function sectionTitle(pathname: string): string {
  const item = [...PRIMARY_NAV, ...MORE_NAV].find(({ href }) => isActive(href, pathname));
  return item?.label ?? "Panel";
}

/** La ruta es una sección del panel (o cuelga de una), aunque su página aún no exista. */
export function isAdminSection(pathname: string): boolean {
  return [...PRIMARY_NAV, ...MORE_NAV].some(({ href }) => isActive(href, pathname));
}
