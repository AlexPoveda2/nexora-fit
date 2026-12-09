import { useQueryClient } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AppError } from "@/shared/domain/errors";
import { FakeStudentRepository } from "@/test/fakes/fake-student-repository";
import { renderWithContainer } from "@/test/render";

import { PlanView } from "./plan-view";

// Simula el refetch en segundo plano (staleTime vencido, foco de la ventana).
function Refetch() {
  const queryClient = useQueryClient();
  return (
    <button type="button" onClick={() => void queryClient.refetchQueries({ queryKey: ["plan"] })}>
      refetch
    </button>
  );
}

it("si el acceso vence con la página abierta, el refetch con 403 muestra «Sin acceso»", async () => {
  const student = new FakeStudentRepository({
    errors: { plan: [undefined, new AppError("NO_ACCESS", 403)] },
  });
  renderWithContainer(
    <>
      <PlanView slug="boxeo" />
      <Refetch />
    </>,
    { student },
  );

  expect(await screen.findByRole("heading", { level: 1, name: "Boxeo" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "refetch" }));

  expect(
    await screen.findByRole("heading", { level: 1, name: "No tienes acceso a este plan" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("heading", { level: 1, name: "Boxeo" })).not.toBeInTheDocument();
});
