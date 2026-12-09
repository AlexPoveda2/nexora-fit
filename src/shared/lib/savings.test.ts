import { savingsPercent } from "./savings";

it("redondea hacia abajo: no promete más de lo real", () => {
  expect(savingsPercent(240000, 640000)).toBe(62); // 62,5 %
  expect(savingsPercent(99000, 100000)).toBe(1);
  expect(savingsPercent(1, 3)).toBe(66); // 66,67 %
  expect(savingsPercent(0, 100000)).toBe(100);
});

it("sin precio anterior, o sin ahorro de al menos 1 %, no hay insignia", () => {
  expect(savingsPercent(240000, undefined)).toBeNull();
  expect(savingsPercent(240000, 240000)).toBeNull();
  expect(savingsPercent(250000, 240000)).toBeNull();
  expect(savingsPercent(99500, 100000)).toBeNull(); // 0,5 %
  expect(savingsPercent(100, 0)).toBeNull();
  expect(savingsPercent(Number.NaN, 100000)).toBeNull();
  expect(savingsPercent(100, Number.NaN)).toBeNull();
});
