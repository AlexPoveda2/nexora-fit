import type { Metadata } from "next";

export const metadata: Metadata = { title: "Inicio · Panel · Nexora Fit" };

// Inicio mínimo del panel para que entrar no caiga en 404. Las ventas del día, la semana y el mes
// (`GET /admin/dashboard`) llegan con HUF-24. En celular, el título ya está en la barra superior.
export default function AdminHomePage() {
  return (
    <div className="flex flex-col gap-2 px-4 py-6 lg:px-8 lg:py-10">
      <h1 className="font-display text-display-2 tracking-[0.01em] max-lg:sr-only">Inicio</h1>
      <p className="text-muted-foreground">Aquí verás las ventas del día, la semana y el mes.</p>
    </div>
  );
}
