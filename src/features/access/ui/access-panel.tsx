import { CalendarCheck, PlayCircle, TrendingUp } from "lucide-react";
import Image from "next/image";

import panelImage from "@/shared/ui/images/hero-provisional.jpg";

const PERKS = [
  { icon: CalendarCheck, text: "Tus rutinas día a día" },
  { icon: PlayCircle, text: "Videos de técnica de cada ejercicio" },
  { icon: TrendingUp, text: "Tu avance en cada plan" },
] as const;

/**
 * Panel de marca de /acceder (issue #188): la foto de la landing con capa oscura y «Tu plan te
 * espera». En escritorio ocupa la mitad izquierda; en celular, una franja arriba del formulario
 * (sin la lista, para que el formulario quede a la vista). Decorativo: el título de la página es
 * el del formulario (h1).
 */
export function AccessPanel() {
  return (
    <div className="dark bg-background text-foreground relative isolate flex min-h-44 flex-col justify-end overflow-hidden lg:min-h-0">
      <Image
        src={panelImage}
        alt=""
        fill
        // Es el elemento del LCP de /acceder (issue #196): sin `priority` salía `loading="lazy"` y
        // el navegador la pedía después del JS. Como en el hero de la landing, Next 15 no le pone
        // prioridad alta sin `fetchPriority`.
        priority
        fetchPriority="high"
        sizes="(min-width: 1024px) 50vw, 100vw"
        placeholder="blur"
        className="-z-10 object-cover object-[50%_60%]"
      />
      <div
        aria-hidden
        className="from-negro via-negro/60 to-negro/10 absolute inset-0 -z-10 bg-linear-to-t"
      />
      {/* En escritorio el texto se alinea con el logo de la barra (Container max-w-6xl, px-8):
          el panel mide la mitad del ancho (100 %), así que el logo está a 100 % − 36rem + 2rem.
          Con % y no con 100vw, que cuenta la barra de scroll y lo corre unos px. */}
      <div className="flex flex-col gap-3 px-4 py-6 md:px-6 lg:py-16 lg:pr-12 lg:pl-[max(2rem,calc(100%-34rem))]">
        <p className="text-muted-foreground text-xs font-semibold tracking-[0.12em] uppercase">
          Área del alumno
        </p>
        <p className="font-display text-display-2 lg:text-display-1 max-w-md tracking-[0.01em]">
          Tu plan te espera
        </p>
        <ul className="mt-3 hidden flex-col gap-3 lg:flex">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <Icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
