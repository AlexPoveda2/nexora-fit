import { Container } from "@/shared/ui/container";

import { RedeemForm } from "./redeem-form";

/**
 * /acceder (planeación §5.2): tema claro, una columna `max-w-md` centrada (VISUAL.md del design
 * system). Entrar con el código es la forma principal de entrar.
 */
export function AccessView() {
  return (
    <Container className="py-10 md:py-16">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-display-2 tracking-[0.01em]">Entra con tu código</h1>
          <p className="text-muted-foreground">
            Escribe el código de acceso que recibiste al comprar para ver tus planes en este
            dispositivo.
          </p>
        </div>
        <RedeemForm />
      </div>
    </Container>
  );
}
