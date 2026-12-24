import {
  approvalRate,
  averageTicket,
  bucketLongLabel,
  bucketShortLabel,
  changePercent,
  changeText,
  durationLabel,
  durationShares,
  levelShares,
  countryName,
  locationShares,
  productShares,
  typeShares,
  type ProductSales,
} from "./sales-report";

const period = (count: number, totalCop: number) => ({
  count,
  totalCop,
  since: "2026-11-09T00:00:00-05:00",
  until: "2026-12-09T00:00:00-05:00",
});

describe("changePercent y changeText", () => {
  it("dice cuánto subió o bajó, redondeado", () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(2, 3)).toBe(-33);
    expect(changeText(50)).toBe("+50 %");
    expect(changeText(-33)).toBe("−33 %");
    expect(changeText(0)).toBe("0 %");
  });

  it("sin ventas antes no compara (no hay un «+∞ %»)", () => {
    expect(changePercent(100, 0)).toBeNull();
  });
});

it("el ticket promedio redondea al peso y es 0 sin ventas", () => {
  expect(averageTicket(period(3, 100000))).toBe(33333);
  expect(averageTicket(period(0, 0))).toBe(0);
});

const products: ProductSales[] = [
  {
    product: { id: "a", slug: "pack", name: "Pack completo", type: "pack" },
    count: 1,
    totalCop: 240000,
  },
  {
    product: { id: "b", slug: "boxeo", name: "Plan Boxeo", type: "plan" },
    count: 2,
    totalCop: 100000,
  },
  {
    product: { id: "c", slug: "running", name: "Plan Running", type: "plan" },
    count: 3,
    totalCop: 160000,
  },
  { product: null, count: 1, totalCop: 0 },
];

it("reparte por producto con la parte de cada uno y nombra el borrado", () => {
  const shares = productShares(products);

  expect(shares.map((s) => [s.label, s.share])).toEqual([
    ["Pack completo", 0.48],
    ["Plan Boxeo", 0.2],
    ["Plan Running", 0.32],
    ["Producto borrado", 0],
  ]);
});

it("cada producto borrado es su propia fila, con su propia clave", () => {
  const gone = { product: null, count: 1, totalCop: 10000 };
  const keys = productShares([gone, gone]).map((s) => s.key);

  expect(new Set(keys).size).toBe(2);
});

it("agrupa por tipo de producto, de lo que más vendió a lo que menos", () => {
  expect(typeShares(products).map((s) => [s.label, s.count, s.totalCop])).toEqual([
    ["Planes por deporte", 5, 260000],
    ["Pack completo", 1, 240000],
    ["Productos borrados", 1, 0],
  ]);
});

it("nombra los niveles y las duraciones", () => {
  expect(
    levelShares([
      { level: "basic", count: 1, totalCop: 1 },
      { level: "intermediate", count: 1, totalCop: 1 },
      { level: null, count: 1, totalCop: 2 },
    ]).map((s) => [s.label, s.share]),
  ).toEqual([
    ["Básico", 0.25],
    ["Intermedio", 0.25],
    ["Los dos (antes de los niveles)", 0.5],
  ]);
  expect([1, 3, 12, null].map((m) => durationLabel(m))).toEqual([
    "1 mes",
    "3 meses",
    "1 año",
    "Otra duración",
  ]);
  expect(durationShares([]).length).toBe(0);
});

it("un reparto sin ingresos no divide entre cero", () => {
  expect(levelShares([{ level: "basic", count: 0, totalCop: 0 }])[0]!.share).toBe(0);
});

describe("approvalRate", () => {
  it("cuenta como aprobadas las que después se anularon, sobre las ya resueltas", () => {
    expect(
      approvalRate({ approved: 6, voided: 1, refunded: 1, declined: 1, expired: 1, pending: 9 }),
    ).toBe(80);
  });

  it("sin órdenes resueltas no hay porcentaje", () => {
    expect(approvalRate({ pending: 2 })).toBeNull();
  });
});

describe("etiquetas de los tramos", () => {
  const bucket = (since: string) => ({ since, until: since, count: 0, totalCop: 0 });

  it("usan la fecha de Colombia aunque en UTC ya sea otro día", () => {
    // 8 de diciembre a medianoche en Bogotá = 5 a. m. UTC.
    const day = bucket("2026-12-08T05:00:00Z");
    expect(bucketShortLabel(day, "day")).toBe("8 dic");
    expect(bucketLongLabel(day, "week")).toBe("Semana del 8 dic");
    expect(bucketShortLabel(bucket("2026-12-01T00:00:00-05:00"), "month")).toBe("dic");
    expect(bucketLongLabel(bucket("2026-12-01T00:00:00-05:00"), "month")).toBe("diciembre de 2026");
  });
});

describe("locationShares", () => {
  it("nombra los países en español y deja «Sin ubicación» para lo que no tiene", () => {
    expect(countryName("CO")).toBe("Colombia");
    expect(countryName("US")).toBe("Estados Unidos");
    expect(countryName(null)).toBe("Sin ubicación");
    expect(countryName("??")).toBe("??");
  });

  it("reparte por país y, dentro, por ciudad sobre el total del país", () => {
    const shares = locationShares([
      {
        country: "CO",
        count: 3,
        totalCop: 300000,
        cities: [
          { city: "Bogotá", count: 2, totalCop: 225000 },
          { city: null, count: 1, totalCop: 75000 },
        ],
      },
      {
        country: null,
        count: 1,
        totalCop: 100000,
        cities: [{ city: null, count: 1, totalCop: 100000 }],
      },
    ]);

    expect(shares.map((s) => [s.label, s.share])).toEqual([
      ["Colombia", 0.75],
      ["Sin ubicación", 0.25],
    ]);
    expect(shares[0]!.cities.map((c) => [c.label, c.share])).toEqual([
      ["Bogotá", 0.75],
      ["Ciudad sin identificar", 0.25],
    ]);
    expect(shares[1]!.cities).toEqual([]);
  });

  it("nombra las 4 primeras ciudades y junta el resto", () => {
    const cities = ["A", "B", "C", "D", "E", "F"].map((city, i) => ({
      city,
      count: 1,
      totalCop: 60000 - i * 10000,
    }));
    const [country] = locationShares([{ country: "CO", count: 6, totalCop: 210000, cities }]);

    expect(country!.cities.map((c) => [c.label, c.count, c.totalCop])).toEqual([
      ["A", 1, 60000],
      ["B", 1, 50000],
      ["C", 1, 40000],
      ["D", 1, 30000],
      ["Otras 2 ciudades", 2, 30000],
    ]);
  });
});
