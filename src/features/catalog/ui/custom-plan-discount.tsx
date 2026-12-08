import { Container } from "@/shared/ui/container";

// Qué pasa después del chat (planeación §9.4): Sam arma el plan a la medida y manda un link de
// pago con el acceso directo ya descontado (lo calcula la API al crear el link, no el front).
// Texto fijo, sin botón: el plan personalizado no se compra desde el sitio.
export function CustomPlanDiscount() {
  return (
    <section aria-labelledby="plan-personalizado-titulo" className="py-16 md:py-24">
      <Container>
        <h2
          id="plan-personalizado-titulo"
          className="font-display text-display-2 tracking-[0.01em]"
        >
          Tu plan personalizado
        </h2>
        <div className="mt-8 flex max-w-prose flex-col gap-4 text-lg">
          <p>
            Si en el chat decidimos armar un plan hecho solo para ti, te envío por WhatsApp un link
            de pago con lo que pagaste por el acceso directo ya descontado.
          </p>
          <p className="text-muted-foreground">
            Cuando pagas, el plan aparece en «Mis planes» con tu mismo código de acceso.
          </p>
        </div>
      </Container>
    </section>
  );
}
