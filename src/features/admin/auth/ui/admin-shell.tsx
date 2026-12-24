"use client";

import { LoaderCircle, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentProps, type ReactNode } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { ADMIN_HOME_PATH } from "@/shared/lib/session-routes";
import { useBottomBar } from "@/shared/ui/bottom-bar";
import { Button } from "@/shared/ui/button";
import { FieldError } from "@/shared/ui/field-error";
import { Separator } from "@/shared/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui/sheet";
import { Skeleton } from "@/shared/ui/skeleton";

import {
  isActive,
  MORE_ICON as MoreIcon,
  MORE_NAV,
  PRIMARY_NAV,
  sectionTitle,
  type AdminNavItem,
} from "./admin-nav";
import { useAdmin, useAdminLogout } from "./use-admin-session";

/** Nombre y correo del admin y «Cerrar sesión»: al pie de la barra lateral y en «Más». */
function AdminSession() {
  const admin = useAdmin();
  const logout = useAdminLogout();

  return (
    <div className="flex flex-col gap-2">
      {admin.data ? (
        <div className="flex min-w-0 flex-col px-3">
          <span className="truncate text-sm font-medium">{admin.data.name}</span>
          <span className="text-muted-foreground truncate text-sm">{admin.data.email}</span>
        </div>
      ) : admin.isError ? (
        // Un 401 ya lo resuelve el manejo global (→ login); aquí solo llegan los demás errores.
        <div className="flex items-center justify-between gap-2 px-3">
          <span className="text-muted-foreground text-sm">No pudimos cargar tu cuenta.</span>
          <Button variant="link" className="h-11 px-0 underline" onClick={() => admin.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 px-3" aria-hidden>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-36" />
        </div>
      )}
      <Button
        variant="ghost"
        className="justify-start px-3"
        disabled={logout.isPending || logout.isSuccess}
        aria-describedby={logout.isError ? "admin-logout-error" : undefined}
        onClick={() => logout.mutate()}
      >
        {logout.isPending || logout.isSuccess ? (
          <LoaderCircle className="motion-safe:animate-spin" aria-hidden />
        ) : (
          <LogOut aria-hidden />
        )}
        {logout.isPending || logout.isSuccess ? "Cerrando sesión…" : "Cerrar sesión"}
      </Button>
      <div className="px-3">
        <FieldError id="admin-logout-error">
          {logout.isError ? errorMessage(logout.error) : null}
        </FieldError>
      </div>
    </div>
  );
}

type NavLinkProps = { item: AdminNavItem; pathname: string } & Omit<
  ComponentProps<typeof Link>,
  "href"
>;

// Pasa el resto de las props a Link: SheetClose (asChild) le agrega el onClick que cierra «Más».
function SidebarLink({ item, pathname, ...props }: NavLinkProps) {
  const active = isActive(item.href, pathname);
  const Icon = item.icon;
  return (
    <Link
      {...props}
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

const bottomItemClass =
  "flex h-full min-h-11 w-full flex-col items-center justify-center gap-1 text-xs font-medium transition-colors";

function BottomLink({ item, pathname }: { item: AdminNavItem; pathname: string }) {
  const active = isActive(item.href, pathname);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(bottomItemClass, active ? "text-primary" : "text-muted-foreground")}
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

function MoreSheet({ pathname }: { pathname: string }) {
  const current = MORE_NAV.find(({ href }) => isActive(href, pathname));
  const active = current !== undefined;
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn(bottomItemClass, active ? "text-primary" : "text-muted-foreground")}
        >
          <MoreIcon className="size-5" aria-hidden />
          Más
          {current ? <span className="sr-only">{`(estás en ${current.label})`}</span> : null}
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="dark pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SheetHeader>
          <SheetTitle>Más</SheetTitle>
        </SheetHeader>
        <nav aria-label="Más secciones" className="flex flex-col gap-1 px-4">
          {MORE_NAV.map((item) => (
            <SheetClose asChild key={item.href}>
              <SidebarLink item={item} pathname={pathname} />
            </SheetClose>
          ))}
        </nav>
        <Separator />
        <div className="px-4">
          <AdminSession />
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Marco del panel (spec AdminShell): contenido en tema claro y navegación oscura. Desde `lg`,
 * barra lateral de 240 px con todas las secciones y la sesión al pie. Por debajo, barra superior
 * con el título de la sección y navegación inferior de 64 px + área segura con Dashboard, Ventas,
 * Alumnos, Videos y «Más» (un `Sheet` desde abajo con el resto y «Cerrar sesión»). Ícono y
 * etiqueta siempre; el destino activo en `primary` con `aria-current="page"`.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const bottomNav = useBottomBar<HTMLElement>();

  return (
    <div className="bg-background text-foreground min-h-svh">
      <aside className="dark bg-background text-foreground border-border fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-6 overflow-y-auto border-r p-4 lg:flex">
        <Link
          href={ADMIN_HOME_PATH}
          className="font-display flex h-11 items-center px-3 text-2xl tracking-wide uppercase"
        >
          Nexora Fit
        </Link>
        <nav aria-label="Secciones del panel" className="flex flex-col gap-1">
          {[...PRIMARY_NAV, ...MORE_NAV].map((item) => (
            <SidebarLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
        <div className="mt-auto">
          <AdminSession />
        </div>
      </aside>

      <header className="dark bg-background text-foreground border-border bleed-safe sticky top-0 z-40 flex h-14 items-center border-b pr-[calc(1rem+env(safe-area-inset-right))] pl-[calc(1rem+env(safe-area-inset-left))] md:h-16 lg:hidden">
        <p className="font-display text-2xl tracking-wide uppercase">{sectionTitle(pathname)}</p>
      </header>

      <main className="pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-60">
        {children}
      </main>

      <nav
        ref={bottomNav}
        aria-label="Secciones del panel"
        className="dark bg-background border-border px-safe fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid h-16 grid-cols-5">
          {PRIMARY_NAV.map((item) => (
            <li key={item.href}>
              <BottomLink item={item} pathname={pathname} />
            </li>
          ))}
          <li>
            <MoreSheet pathname={pathname} />
          </li>
        </ul>
      </nav>
    </div>
  );
}
