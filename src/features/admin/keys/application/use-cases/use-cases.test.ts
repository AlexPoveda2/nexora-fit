import { FakeKeysRepository, sampleKey } from "@/test/fakes/fake-keys-repository";

import {
  InvalidContactError,
  InvalidCourtesyError,
  InvalidUntilError,
} from "../../domain/key-actions";

import { extendEntitlement } from "./extend-entitlement";
import { grantCourtesy } from "./grant-courtesy";
import { updateContact } from "./update-contact";

const laura = sampleKey();
const form = { name: laura.name, email: laura.email, whatsapp: laura.whatsapp ?? "" };

describe("updateContact", () => {
  it("sin cambios no llama a la API", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await expect(updateContact(keys, laura, form)).resolves.toBeNull();
    expect(keys.callsTo("updateContact")).toEqual([]);
  });

  it("manda solo lo que cambió", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    const updated = await updateContact(keys, laura, { ...form, email: "Laura.G@correo.com" });
    expect(keys.callsTo("updateContact")).toEqual([[laura.id, { email: "laura.g@correo.com" }]]);
    expect(updated?.email).toBe("laura.g@correo.com");
  });

  it("un campo que no vale no llega a la API", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await expect(updateContact(keys, laura, { ...form, name: " " })).rejects.toBeInstanceOf(
      InvalidContactError,
    );
    expect(keys.callsTo("updateContact")).toEqual([]);
  });
});

describe("grantCourtesy", () => {
  const running = { id: "p-run", name: "Running", isCustom: false, keyId: null };

  it("valida y manda", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await grantCourtesy(keys, laura.id, {
      type: "plan",
      plan: running,
      level: "intermediate",
      days: 30,
    });
    expect(keys.callsTo("grantCourtesy")).toEqual([
      [laura.id, { type: "plan", plan: running, level: "intermediate", days: 30 }],
    ]);
    await expect(
      grantCourtesy(keys, laura.id, { type: "direct_access", plan: null, level: null, days: 0 }),
    ).rejects.toBeInstanceOf(InvalidCourtesyError);
    expect(keys.callsTo("grantCourtesy")).toHaveLength(1);
  });

  it("un plan estándar sin nivel no llega a la API", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await expect(
      grantCourtesy(keys, laura.id, { type: "plan", plan: running, level: null, days: 30 }),
    ).rejects.toMatchObject({ field: "level" });
    expect(keys.callsTo("grantCourtesy")).toEqual([]);
  });
});

describe("extendEntitlement", () => {
  const now = new Date("2026-12-09T15:00:00Z");
  const box = laura.entitlements[0]!;

  it("manda el día si es de hoy en adelante", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await extendEntitlement(keys, { entitlement: box, until: "2027-03-31", now });
    expect(keys.callsTo("updateEntitlement")).toEqual([["e-box", { until: "2027-03-31" }]]);
  });

  it("un día pasado no llega a la API", async () => {
    const keys = new FakeKeysRepository({ keys: [laura] });
    await expect(
      extendEntitlement(keys, { entitlement: box, until: "2026-12-08", now }),
    ).rejects.toBeInstanceOf(InvalidUntilError);
    expect(keys.callsTo("updateEntitlement")).toEqual([]);
  });
});
