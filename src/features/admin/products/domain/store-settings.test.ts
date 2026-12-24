import { AppError } from "@/shared/domain/errors";

import {
  InvalidStoreSettingsError,
  isInvalidLevelUpDiscount,
  parseLevelUpDiscount,
} from "./store-settings";

describe("parseLevelUpDiscount", () => {
  it.each([
    ["20", 20],
    [" 35 ", 35],
    ["15 %", 15],
    ["0", 0],
    ["90", 90],
  ])("«%s» → %s", (raw, value) => {
    expect(parseLevelUpDiscount(raw)).toBe(value);
  });

  it.each(["", "95", "91", "-5", "12.5", "12,5", "veinte", "1000"])("«%s» no vale", (raw) => {
    expect(() => parseLevelUpDiscount(raw)).toThrow(InvalidStoreSettingsError);
  });
});

it("isInvalidLevelUpDiscount: la validación o el 422 de la API", () => {
  expect(isInvalidLevelUpDiscount(new InvalidStoreSettingsError())).toBe(true);
  expect(isInvalidLevelUpDiscount(new AppError("INVALID_STORE_SETTINGS", 422))).toBe(true);
  expect(isInvalidLevelUpDiscount(new AppError("NETWORK_ERROR", 0))).toBe(false);
});
