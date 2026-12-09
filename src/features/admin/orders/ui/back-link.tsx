import { ChevronLeft } from "lucide-react";
import Link from "next/link";

/** «‹ Ventas»: vuelve a la lista de órdenes. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="text-muted-foreground hover:text-foreground -ml-2 flex min-h-11 w-fit items-center gap-1 px-2 text-sm font-medium"
    >
      <ChevronLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
