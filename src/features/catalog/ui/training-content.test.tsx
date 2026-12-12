import { screen, within } from "@testing-library/react";

import { samplePublicPlan } from "@/test/fakes/fake-catalog-repository";
import { renderWithContainer } from "@/test/render";

import { TrainingContent } from "./training-content";

it("muestra la muestra gratis, los videos por deporte y el día de ejemplo", () => {
  renderWithContainer(<TrainingContent plans={[samplePublicPlan]} />);

  expect(
    screen.getByRole("heading", { level: 2, name: "Todo lo que necesitas para entrenar" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reproducir Golpe recto" })).toBeInTheDocument();
  expect(screen.getByText("Así se ve una clase técnica:")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 3, name: "2 videos de técnica" }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("list", { name: "Categorías de Boxeo" })).getByText("Golpes"),
  ).toBeInTheDocument();

  expect(screen.getByRole("heading", { level: 4, name: "Boxeo — Día 1" })).toBeInTheDocument();
  expect(screen.getByText("Movilidad articular general")).toBeInTheDocument();
  expect(screen.getByText("1 bloque más en el plan completo")).toBeInTheDocument();
});

it("sin muestra, videos ni día de ejemplo no muestra la sección", () => {
  const empty = { ...samplePublicPlan, freeSample: null, sampleDay: null, syllabus: [] };
  renderWithContainer(<TrainingContent plans={[empty]} />);
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
});
