import {
  assertValidPassword,
  InvalidPasswordError,
  isValidPassword,
  passwordLength,
} from "./password";

it("acepta de 12 a 128 caracteres", () => {
  expect(isValidPassword("a".repeat(12))).toBe(true);
  expect(isValidPassword("a".repeat(128))).toBe(true);
  expect(isValidPassword("a".repeat(11))).toBe(false);
  expect(isValidPassword("a".repeat(129))).toBe(false);
});

it("cuenta caracteres como la API, no unidades UTF-16", () => {
  // Cada emoji ocupa 2 unidades UTF-16 pero es un carácter.
  expect(passwordLength("💪".repeat(6))).toBe(6);
  expect(isValidPassword("💪".repeat(12))).toBe(true);
  expect(isValidPassword("💪".repeat(65))).toBe(true);
});

it("no quita espacios: una de solo espacios también cuenta", () => {
  expect(isValidPassword(" ".repeat(12))).toBe(true);
  expect(() => assertValidPassword(" ".repeat(11))).toThrow(InvalidPasswordError);
});
