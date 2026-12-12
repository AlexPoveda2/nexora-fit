import {
  checkoutPath,
  daysLeftLabel,
  daysUntil,
  firstName,
  hasNoPlans,
  isExpired,
  isRunningOut,
  progressLabel,
  progressPercent,
  renewalBadge,
  type Overview,
} from "./overview";

describe("firstName", () => {
  it("saluda con el primer nombre del nombre completo del checkout", () => {
    expect(firstName("Laura Gómez")).toBe("Laura");
    expect(firstName("  María José   Ruiz ")).toBe("María");
  });

  it("deja igual un nombre de una sola palabra", () => {
    expect(firstName("Laura")).toBe("Laura");
  });

  it("devuelve vacío si no hay nombre", () => {
    expect(firstName("   ")).toBe("");
  });
});

describe("progreso", () => {
  it("calcula el porcentaje redondeado", () => {
    expect(progressPercent({ completedDays: 5, totalDays: 24 })).toBe(21);
    expect(progressPercent({ completedDays: 24, totalDays: 24 })).toBe(100);
  });

  it("un plan sin días cargados va en 0 sin dividir por cero", () => {
    expect(progressPercent({ completedDays: 0, totalDays: 0 })).toBe(0);
  });

  it("nunca pasa de 100 aunque la API cuente de más", () => {
    expect(progressPercent({ completedDays: 30, totalDays: 24 })).toBe(100);
  });

  it("dice cuántos días lleva", () => {
    expect(progressLabel({ completedDays: 5, totalDays: 24 })).toBe("5 de 24 días");
    expect(progressLabel({ completedDays: 0, totalDays: 1 })).toBe("0 de 1 día");
  });
});

describe("acceso directo", () => {
  it("dice los días que quedan en singular y plural", () => {
    const status = { active: true, questionnaireCompleted: false };
    expect(daysLeftLabel({ ...status, daysLeft: 21 })).toBe("Quedan 21 días");
    expect(daysLeftLabel({ ...status, daysLeft: 1 })).toBe("Queda 1 día");
  });

  it("activo pero sin días también cuenta como vencido", () => {
    const status = { active: true, daysLeft: 0, questionnaireCompleted: false };
    expect(isExpired(status)).toBe(true);
    expect(daysLeftLabel(status)).toBe("Venció");
    expect(isRunningOut(status)).toBe(false);
  });

  it("dice que venció cuando ya no está activo", () => {
    expect(daysLeftLabel({ active: false, daysLeft: 0, questionnaireCompleted: true })).toBe(
      "Venció",
    );
  });

  it("avisa con 3 días o menos mientras está activo", () => {
    const status = { active: true, questionnaireCompleted: false };
    expect(isRunningOut({ ...status, daysLeft: 4 })).toBe(false);
    expect(isRunningOut({ ...status, daysLeft: 3 })).toBe(true);
    expect(isRunningOut({ ...status, active: false, daysLeft: 0 })).toBe(false);
  });
});

describe("hasNoPlans", () => {
  const base: Overview = {
    student: { name: "Pedro Ruiz", publicId: "FRPED3" },
    customPlans: [],
    ownedPlans: [],
    lockedPlans: [{ slug: "boxeo", name: "Boxeo", unlock: null }],
    packUpgrade: null,
    directAccess: { active: true, daysLeft: 20, questionnaireCompleted: false },
  };

  it("es vacío si solo tiene el acceso directo", () => {
    expect(hasNoPlans(base)).toBe(true);
  });

  it("no es vacío con un plan comprado o un personalizado", () => {
    const owned = {
      slug: "boxeo",
      name: "Boxeo",
      expiresAt: "2027-10-23T00:00:00Z",
      renewal: null,
      progress: { completedDays: 0, totalDays: 12 },
    };
    expect(hasNoPlans({ ...base, ownedPlans: [owned] })).toBe(false);
    const custom = {
      slug: "p-3h8k2q",
      name: "Plan de Laura",
      status: "active" as const,
      expiresAt: "2027-06-27T00:00:00Z",
      whatsappUrl: null,
    };
    expect(hasNoPlans({ ...base, customPlans: [custom] })).toBe(false);
    // Uno que Sam todavía arma también cuenta: no es «Aún no tienes planes» (PER-5).
    const awaiting = {
      slug: "p-3h8k2q",
      name: "Plan de Laura",
      status: "awaiting" as const,
      awaitingSince: "2026-12-10T15:00:00Z",
      whatsappUrl: null,
    };
    expect(hasNoPlans({ ...base, customPlans: [awaiting] })).toBe(false);
  });
});

describe("plan por renovar", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");

  it("daysUntil cuenta días de calendario en la hora de Colombia", () => {
    // now: 8 dic 7:00 a. m. en Bogotá.
    expect(daysUntil("2026-12-13T11:00:00Z", now)).toBe(5);
    // 8 dic 11:00 p. m. en Bogotá: vence hoy, aunque falten 16 horas.
    expect(daysUntil("2026-12-09T04:00:00Z", now)).toBe(0);
    // 9 dic 1:00 a. m. en Bogotá: mañana.
    expect(daysUntil("2026-12-09T06:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-07T12:00:00Z", now)).toBe(0);
    // expires_at es exclusivo (#179): medianoche del 10 en Bogotá → el último día es el 9.
    expect(daysUntil("2026-12-10T05:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-09T05:00:00Z", now)).toBe(0);
    expect(daysUntil("x", now)).toBe(0);
  });

  it("renewalBadge dice los días que faltan", () => {
    expect(renewalBadge(5)).toBe("Vence en 5 días");
    expect(renewalBadge(1)).toBe("Vence mañana");
    expect(renewalBadge(0)).toBe("Vence hoy");
  });

  it("checkoutPath lleva al checkout del producto", () => {
    expect(checkoutPath("plan-boxeo")).toBe("/checkout/plan-boxeo");
  });
});
