import Link from "next/link";

import { STUDENT_HOME_PATH } from "@/shared/lib/student-session";
import { Container } from "@/shared/ui/container";

import { SessionMenu } from "./session-menu";

/**
 * Barra del área del alumno (layout de `/mis-planes`): siempre oscura como la del sitio, con el
 * logo hacia «Mis planes» y el `SessionMenu`. `sticky`: el contenido empieza debajo sin compensar
 * el alto.
 */
export function StudentHeader() {
  return (
    <header className="dark bg-background text-foreground border-border bleed-safe px-safe sticky top-0 z-40 border-b">
      <Container className="flex h-14 items-center justify-between gap-2 md:h-16">
        <Link
          href={STUDENT_HOME_PATH}
          className="font-display shrink-0 text-2xl tracking-wide whitespace-nowrap uppercase"
        >
          Nexora Fit
        </Link>
        <SessionMenu />
      </Container>
    </header>
  );
}
