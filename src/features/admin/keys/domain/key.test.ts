import {
  creditKindText,
  creditState,
  deviceText,
  entitlementLevelText,
  entitlementName,
  entitlementState,
  keyStatusText,
  orderLevel,
  pageCount,
  pageRange,
  sortEntitlements,
  type KeyEntitlement,
} from "./key";

const NOW = new Date("2026-12-09T15:00:00Z");

const entitlement = (over: Partial<KeyEntitlement> = {}): KeyEntitlement => ({
  id: "e-1",
  type: "plan",
  plan: { id: "p-1", slug: "boxeo", name: "Boxeo", isCustom: false },
  order: null,
  startsAt: "2026-12-01T05:00:00Z",
  endsAt: "2027-12-01T05:00:00Z",
  revoked: false,
  active: true,
  level: null,
  awaitingAuthorizationSince: null,
  ...over,
});

describe("entitlementState", () => {
  it("revocado gana a todo, luego el active de la API", () => {
    expect(entitlementState(entitlement({ revoked: true }), NOW)).toBe("revoked");
    expect(entitlementState(entitlement(), NOW)).toBe("active");
  });

  it("un personalizado pagado que espera a Sam está «por autorizar», salvo revocado", () => {
    const awaiting = { awaitingAuthorizationSince: "2026-12-08T15:00:00Z", active: false };
    expect(entitlementState(entitlement(awaiting), NOW)).toBe("awaiting");
    expect(entitlementState(entitlement({ ...awaiting, revoked: true }), NOW)).toBe("revoked");
  });

  it("uno que no rige es programado si empieza después de hoy y vencido si no", () => {
    expect(
      entitlementState(entitlement({ active: false, startsAt: "2026-12-14T05:00:00Z" }), NOW),
    ).toBe("scheduled");
    expect(
      entitlementState(
        entitlement({ active: false, startsAt: "2025-01-01T05:00:00Z", endsAt: "2026-01-01" }),
        NOW,
      ),
    ).toBe("expired");
  });
});

it("sortEntitlements: vigentes, programados, vencidos y revocados; dentro, por inicio", () => {
  const list = [
    entitlement({ id: "revocado", revoked: true }),
    entitlement({ id: "vencido", active: false, startsAt: "2025-01-01T05:00:00Z" }),
    entitlement({ id: "programado", active: false, startsAt: "2026-12-14T05:00:00Z" }),
    entitlement({ id: "vigente-2", startsAt: "2026-12-05T05:00:00Z" }),
    entitlement({ id: "vigente-1", startsAt: "2026-11-29T05:00:00Z" }),
  ];

  expect(sortEntitlements(list, NOW).map((e) => e.id)).toEqual([
    "vigente-1",
    "vigente-2",
    "programado",
    "vencido",
    "revocado",
  ]);
  expect(list[0]!.id).toBe("revocado");
});

it("entitlementName: el plan, o «Acceso directo»", () => {
  expect(entitlementName(entitlement())).toBe("Boxeo");
  expect(entitlementName(entitlement({ type: "direct_access", plan: null }))).toBe(
    "Acceso directo",
  );
  expect(entitlementName(entitlement({ type: "otro", plan: null }))).toBe("Acceso");
});

it("entitlementLevelText: el nivel, «Todos los niveles» en un estándar sin nivel, nada sin niveles", () => {
  expect(entitlementLevelText(entitlement({ level: "basic" }))).toBe("Básico");
  expect(entitlementLevelText(entitlement({ level: "intermediate" }))).toBe("Intermedio");
  // Comprado antes de los niveles (NIV-6): da los dos.
  expect(entitlementLevelText(entitlement())).toBe("Todos los niveles");
  expect(
    entitlementLevelText(
      entitlement({ plan: { id: "p-2", slug: "mio", name: "Plan de Laura", isCustom: true } }),
    ),
  ).toBeNull();
  expect(entitlementLevelText(entitlement({ type: "direct_access", plan: null }))).toBeNull();
});

it("orderLevel: el nivel de los accesos que dio la orden", () => {
  const order = { id: "o-1", reference: "NXF-AAAA11" };
  const entitlements = [
    entitlement({ order: null, level: "basic" }),
    entitlement({ order, level: "intermediate" }),
    entitlement({ order: { id: "o-2", reference: "NXF-BBBB22" }, level: null }),
  ];
  expect(orderLevel("o-1", entitlements)).toBe("intermediate");
  expect(orderLevel("o-2", entitlements)).toBeNull();
  expect(orderLevel("o-3", entitlements)).toBeNull();
});

it("keyStatusText", () => {
  expect(keyStatusText({ active: true })).toBe("Con acceso");
  expect(keyStatusText({ active: false })).toBe("Sin acceso");
});

it("créditos: tipo y estado en palabras, con lo desconocido de respaldo", () => {
  expect(creditKindText("pack_upgrade")).toBe("Mejora al pack");
  expect(creditKindText("direct_access")).toBe("Acceso directo");
  expect(creditKindText("nuevo")).toBe("Crédito");
  expect(creditState("reserved")).toEqual({ label: "Reservado", tone: "warning" });
  expect(creditState("consumed").label).toBe("Usado");
  expect(creditState("raro")).toEqual({ label: "Estado desconocido", tone: "neutral" });
});

describe("deviceText", () => {
  it.each([
    [
      "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Chrome en Android",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Safari en iPhone",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      "Edge en Windows",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:132.0) Gecko/20100101 Firefox/132.0",
      "Firefox en Mac",
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36",
      "Chrome en Linux",
    ],
    ["curl/8.5.0", "Dispositivo desconocido"],
  ])("%s → %s", (ua, text) => {
    expect(deviceText(ua)).toBe(text);
  });
});

it("paginación: rango visible y páginas (nunca menos de 1)", () => {
  expect(pageRange(2, 20, 17, 37)).toEqual({ from: 21, to: 37, total: 37 });
  expect(pageRange(1, 20, 0, 0)).toBeNull();
  expect(pageCount(37, 20)).toBe(2);
  expect(pageCount(0, 20)).toBe(1);
});
