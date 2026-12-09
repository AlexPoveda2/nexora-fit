import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { CUSTOM_PLANS_PATH } from "./paths";

/** «‹ Personalizados»: vuelve a la lista. */
export function BackLink() {
  return (
    <Link
      href={CUSTOM_PLANS_PATH}
      className="text-muted-foreground hover:text-foreground -ml-2 flex min-h-11 w-fit items-center gap-1 px-2 text-sm font-medium"
    >
      <ChevronLeft className="size-4" aria-hidden />
      Personalizados
    </Link>
  );
}
