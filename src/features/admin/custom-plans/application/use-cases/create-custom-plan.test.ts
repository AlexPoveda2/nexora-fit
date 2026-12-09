import { FakeCustomPlansRepository, STUDENTS } from "@/test/fakes/fake-custom-plans-repository";

import { createCustomPlan } from "./create-custom-plan";

it("crea el plan con el nombre sin espacios de más y devuelve lo que calcula la API", async () => {
  const repo = new FakeCustomPlansRepository({ credit: 80_000 });

  const plan = await createCustomPlan(repo, {
    keyId: STUDENTS[0]!.keyId,
    name: "  Boxeo + Running  ",
    priceCop: 400_000,
  });

  expect(repo.callsTo("create")).toEqual([
    [{ keyId: STUDENTS[0]!.keyId, name: "Boxeo + Running", priceCop: 400_000 }],
  ]);
  expect(plan).toMatchObject({ creditCop: 80_000, totalCop: 320_000 });
});
