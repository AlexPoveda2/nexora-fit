import { screen, within } from "@testing-library/react";

import { AppError } from "@/shared/domain/errors";
import { FakePlansEditorRepository, PLAN_ID } from "@/test/fakes/fake-plans-editor-repository";
import { renderWithContainer } from "@/test/render";

import { PlansList } from "./plans-list";

it("separa los planes estándar de los personalizados y enlaza cada uno a su editor", async () => {
  renderWithContainer(<PlansList />, { plansEditor: new FakePlansEditorRepository() });

  const standard = await screen.findByRole("region", { name: "Planes estándar" });
  const boxeo = within(standard).getByRole("link", { name: /Boxeo/ });
  expect(boxeo).toHaveAttribute("href", `/admin/planes/${PLAN_ID}`);
  expect(within(standard).getByRole("link", { name: /Calistenia/ })).toHaveTextContent(
    "Sin publicar",
  );
  const custom = screen.getByRole("region", { name: "Personalizados" });
  expect(within(custom).getByRole("link", { name: /Plan de Laura/ })).toBeInTheDocument();
});

it("sin personalizados lo dice", async () => {
  const plansEditor = new FakePlansEditorRepository({
    plans: [
      { id: PLAN_ID, slug: "boxeo", sport: "BOX", name: "Boxeo", isCustom: false, published: true },
    ],
  });
  renderWithContainer(<PlansList />, { plansEditor });

  expect(await screen.findByText("Ningún plan personalizado todavía.")).toBeInTheDocument();
});

it("si la lista no carga, ofrece reintentar", async () => {
  renderWithContainer(<PlansList />, {
    // 403: los 4xx no se reintentan solos, el error se ve enseguida.
    plansEditor: new FakePlansEditorRepository({ plans: new AppError("FORBIDDEN", 403) }),
  });

  expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});
