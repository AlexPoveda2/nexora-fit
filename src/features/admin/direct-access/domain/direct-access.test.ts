import { sampleBuyer } from "@/test/fakes/fake-direct-access-repository";

import { accessText, sportLabel } from "./direct-access";

describe("accessText", () => {
  it("dice los días que quedan o cuándo venció", () => {
    expect(accessText(sampleBuyer({ daysLeft: 12 }), "x")).toBe("Quedan 12 días");
    expect(accessText(sampleBuyer({ daysLeft: 1 }), "x")).toBe("Queda 1 día");
    expect(accessText(sampleBuyer({ daysLeft: 0 }), "x")).toBe("Queda 1 día");
    expect(accessText(sampleBuyer({ active: false, daysLeft: 0 }), "3/12/2026")).toBe(
      "Venció el 3/12/2026",
    );
  });
});

it("sportLabel nombra los deportes y deja tal cual un código desconocido", () => {
  expect(sportLabel("CAL")).toBe("Calistenia");
  expect(sportLabel("XYZ")).toBe("XYZ");
});
