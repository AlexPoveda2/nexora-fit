import type { Metadata } from "next";

import { readOrSkipDuringBuild } from "@/core/build-phase";
import { getServerContainer } from "@/core/server-container";
import {
  Contact,
  CustomPlan,
  Faq,
  Hero,
  HowItWorks,
  PlanCatalog,
  Pricing,
  TrainingContent,
} from "@/features/catalog";

import { publicPageMetadata } from "./page-metadata";

// Precios del catálogo con ISR de 5 min (planeación front §2.1, guía §5.1).
export const revalidate = 300;

export const metadata: Metadata = publicPageMetadata({
  title: "Nexora Fit",
  description:
    "Planes de boxeo, calistenia, running y gimnasio con videos de técnica y rutinas listas para seguir.",
  path: "/",
});

// Lee /catalog y la página pública de cada plan (/plans/{slug}, memoizada por petición en el
// contenedor del servidor y cacheada con la misma ISR): de ahí salen los niveles, los conteos de
// videos, la muestra gratis y el día de ejemplo. Son 4 planes, en paralelo. Si la página de un
// plan falla, solo esa tarjeta pierde el detalle (se sigue vendiendo con /catalog): la landing ya
// dependía solo de /catalog y un plan roto no debe tumbarla ni romper el build.
async function readLanding() {
  const { catalog } = getServerContainer();
  const data = await catalog.getCatalog();
  const details = await Promise.allSettled(data.plans.map((plan) => catalog.getPlan(plan.slug)));
  return {
    ...data,
    offers: data.plans.map((plan, index) => {
      const result = details[index];
      if (result?.status === "rejected") {
        console.error(`No se pudo leer /plans/${plan.slug} para la landing.`, result.reason);
      }
      return { plan, details: result?.status === "fulfilled" ? result.value : null };
    }),
  };
}

// Landing (planeación §3, con el orden y las vistas del video de referencia de Alex). Ritmo de
// fondos: hero oscuro · cómo funciona claro · catálogo humo · contenido oscuro · precios claro
// (con la tarjeta roja del pack) · plan personalizado humo · preguntas claro · contacto carbón ·
// footer negro. Lo que depende de la API se omite si el build corre sin ella
// (readOrSkipDuringBuild) hasta la primera revalidación, y un producto inactivo (`null`) no se
// ofrece.
export default async function HomePage() {
  const landing = await readOrSkipDuringBuild(readLanding);
  const details = landing?.offers.flatMap((offer) => (offer.details ? [offer.details] : [])) ?? [];

  return (
    <>
      <Hero />
      <HowItWorks eyebrow="Cómo funciona" title="Tres pasos y a entrenar" tone="background" />
      {landing && <PlanCatalog offers={landing.offers} />}
      <TrainingContent plans={details} />
      {landing && <Pricing plans={landing.plans} pack={landing.pack} />}
      {landing?.directAccess && <CustomPlan offer={landing.directAccess} plans={landing.plans} />}
      <Faq directAccessDays={landing?.directAccess?.accessDays ?? null} />
      <Contact directAccess={Boolean(landing?.directAccess)} />
    </>
  );
}
