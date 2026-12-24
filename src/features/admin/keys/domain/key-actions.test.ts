import { AppError } from "@/shared/domain/errors";

import {
  bogotaToday,
  contactChanges,
  courtesyNeedsLevel,
  courtesyPlans,
  devicesText,
  emailTakenBy,
  hasChanges,
  InvalidContactError,
  isSuperseded,
  lastDay,
  rejectedContactField,
  rejectedCourtesyField,
  untilRange,
  validateCourtesy,
  validateUntil,
} from "./key-actions";

const laura = { name: "Laura Gómez", email: "laura@correo.com", whatsapp: "+573001112233" };
const form = (over = {}) => ({
  name: laura.name,
  email: laura.email,
  whatsapp: laura.whatsapp,
  ...over,
});

describe("contactChanges", () => {
  it("solo lo que cambió, limpio", () => {
    expect(contactChanges(laura, form())).toEqual({});
    expect(hasChanges(contactChanges(laura, form()))).toBe(false);
    expect(
      contactChanges(laura, form({ name: "  Laura   Gómez R. ", email: " Laura.G@Correo.com " })),
    ).toEqual({
      name: "Laura Gómez R.",
      email: "laura.g@correo.com",
    });
  });

  it("un WhatsApp vacío lo borra (null); otro celular de Colombia se manda tal cual", () => {
    expect(contactChanges(laura, form({ whatsapp: "  " }))).toEqual({ whatsapp: null });
    expect(contactChanges(laura, form({ whatsapp: "300 999 8877" }))).toEqual({
      whatsapp: "300 999 8877",
    });
    expect(contactChanges({ ...laura, whatsapp: null }, form({ whatsapp: "" }))).toEqual({});
  });

  it.each([
    [{ name: "   " }, "name"],
    [{ name: "x".repeat(161) }, "name"],
    [{ email: "laura@correo" }, "email"],
    [{ email: "laura correo@x.com" }, "email"],
    [{ whatsapp: "12345" }, "whatsapp"],
    [{ whatsapp: "+1 300 123 4567" }, "whatsapp"],
  ])("%j no vale: marca %s", (over, field) => {
    expect(() => contactChanges(laura, form(over))).toThrow(InvalidContactError);
    try {
      contactChanges(laura, form(over));
    } catch (error) {
      expect(rejectedContactField(error)).toBe(field);
    }
  });
});

it("rejectedContactField y emailTakenBy leen los errores de la API", () => {
  expect(
    rejectedContactField(new AppError("INVALID_CUSTOMER_DATA", 422, undefined, { field: "email" })),
  ).toBe("email");
  expect(rejectedContactField(new AppError("INVALID_CUSTOMER_DATA", 422))).toBeNull();
  expect(emailTakenBy(new AppError("EMAIL_TAKEN", 409, undefined, { key_id: "k-2" }))).toBe("k-2");
  expect(emailTakenBy(new AppError("EMAIL_TAKEN", 409))).toBeNull();
  expect(emailTakenBy(new AppError("NOT_FOUND", 404))).toBeNull();
});

it("courtesyPlans: los estándar y el personalizado de este alumno", () => {
  const plans = [
    { id: "box", name: "Boxeo", isCustom: false, keyId: null },
    { id: "mio", name: "Plan de Laura", isCustom: true, keyId: "k-1" },
    { id: "otro", name: "Plan de Marta", isCustom: true, keyId: "k-2" },
  ];
  expect(courtesyPlans(plans, "k-1").map((p) => p.id)).toEqual(["box", "mio"]);
});

describe("validateCourtesy", () => {
  const box = { id: "box", name: "Boxeo", isCustom: false, keyId: null };
  const mine = { id: "mio", name: "Plan de Laura", isCustom: true, keyId: "k-1" };

  it("el acceso directo no lleva plan ni nivel; el plan sí", () => {
    expect(
      validateCourtesy({ type: "direct_access", plan: box, level: "basic", days: 30 }),
    ).toEqual({ type: "direct_access", plan: null, level: null, days: 30 });
    expect(() =>
      validateCourtesy({ type: "plan", plan: null, level: "basic", days: 30 }),
    ).toThrow();
  });

  it("un plan estándar pide el nivel (NIV-1); el personalizado no lo lleva", () => {
    let error: unknown;
    try {
      validateCourtesy({ type: "plan", plan: box, level: null, days: 30 });
    } catch (caught) {
      error = caught;
    }
    expect(rejectedCourtesyField(error)).toBe("level");
    expect(validateCourtesy({ type: "plan", plan: box, level: "intermediate", days: 30 })).toEqual({
      type: "plan",
      plan: box,
      level: "intermediate",
      days: 30,
    });
    expect(validateCourtesy({ type: "plan", plan: mine, level: "basic", days: 30 })).toEqual({
      type: "plan",
      plan: mine,
      level: null,
      days: 30,
    });
  });

  it("courtesyNeedsLevel: solo un plan estándar", () => {
    expect(courtesyNeedsLevel("plan", box)).toBe(true);
    expect(courtesyNeedsLevel("plan", mine)).toBe(false);
    expect(courtesyNeedsLevel("plan", null)).toBe(false);
    expect(courtesyNeedsLevel("direct_access", box)).toBe(false);
  });

  it.each([0, 731, 2.5, Number.NaN])("%s días no vale", (days) => {
    let error: unknown;
    try {
      validateCourtesy({ type: "direct_access", plan: null, level: null, days });
    } catch (caught) {
      error = caught;
    }
    expect(rejectedCourtesyField(error)).toBe("days");
  });

  it("rejectedCourtesyField traduce el campo de la API", () => {
    expect(
      rejectedCourtesyField(
        new AppError("INVALID_ENTITLEMENT", 422, undefined, { field: "plan_id" }),
      ),
    ).toBe("planId");
    expect(
      rejectedCourtesyField(
        new AppError("INVALID_ENTITLEMENT", 422, undefined, { field: "level" }),
      ),
    ).toBe("level");
    // Un plan estándar sin nivel (o un nivel que el plan no tiene).
    expect(rejectedCourtesyField(new AppError("LEVEL_UNAVAILABLE", 422))).toBe("level");
  });
});

describe("fechas de los accesos (Colombia)", () => {
  it("hoy en Colombia, aunque en UTC ya sea mañana", () => {
    expect(bogotaToday(new Date("2026-12-10T03:00:00Z"))).toBe("2026-12-09");
  });

  it("ends_at es exclusivo: ajustado hasta el 31 termina el 1 a medianoche", () => {
    expect(lastDay("2027-01-01T05:00:00Z")).toBe("2026-12-31");
    // Uno que termina a media tarde sirve hasta ese día.
    expect(lastDay("2026-12-19T04:43:55.100Z")).toBe("2026-12-18");
  });

  it("una fecha que no se puede leer no rompe la pantalla", () => {
    expect(lastDay("mañana")).toBe("");
  });

  it("untilRange: desde hoy (o el inicio, si es después) y hasta 730 días más", () => {
    const now = new Date("2026-12-09T15:00:00Z");
    expect(
      untilRange({ startsAt: "2026-12-01T05:00:00Z", endsAt: "2027-01-01T05:00:00Z" }, now),
    ).toEqual({ min: "2026-12-09", max: "2028-12-30" });
    // En cola: no puede terminar antes de empezar.
    expect(
      untilRange({ startsAt: "2027-03-01T05:00:00Z", endsAt: "2028-03-01T05:00:00Z" }, now).min,
    ).toBe("2027-03-01");
    // Ya vencido: el tope cuenta desde hoy.
    expect(
      untilRange({ startsAt: "2025-01-01T05:00:00Z", endsAt: "2026-01-01T05:00:00Z" }, now).max,
    ).toBe("2028-12-07");
  });

  it("validateUntil: dentro del rango", () => {
    const range = { min: "2026-12-09", max: "2028-12-30" };
    expect(validateUntil("2026-12-09", range)).toBe("2026-12-09");
    expect(() => validateUntil("2026-12-08", range)).toThrow();
    expect(() => validateUntil("2028-12-31", range)).toThrow();
    expect(() => validateUntil("", range)).toThrow();
  });

  it("isSuperseded", () => {
    expect(
      isSuperseded(
        new AppError("INVALID_ENTITLEMENT", 422, undefined, {
          field: "until",
          reason: "superseded",
        }),
      ),
    ).toBe(true);
    expect(
      isSuperseded(new AppError("INVALID_ENTITLEMENT", 422, undefined, { field: "until" })),
    ).toBe(false);
  });
});

it("un WhatsApp de solo separadores lo borra, como el back", () => {
  expect(contactChanges(laura, form({ whatsapp: " - ( ) " }))).toEqual({ whatsapp: null });
});

it("devicesText", () => {
  expect(devicesText(1)).toBe("1 dispositivo");
  expect(devicesText(3)).toBe("3 dispositivos");
});
