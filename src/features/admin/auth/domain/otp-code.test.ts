import { InvalidOtpFormatError, normalizeOtpCode } from "./otp-code";

describe("normalizeOtpCode", () => {
  it("deja los 6 dígitos sin espacios ni guiones", () => {
    expect(normalizeOtpCode("123456")).toBe("123456");
    expect(normalizeOtpCode(" 123 456 ")).toBe("123456");
    expect(normalizeOtpCode("123-456")).toBe("123456");
    expect(normalizeOtpCode("123 456")).toBe("123456");
  });

  it("falla si no son exactamente 6 dígitos", () => {
    for (const raw of ["", "12345", "1234567", "12345a", "١٢٣٤٥٦"]) {
      expect(() => normalizeOtpCode(raw)).toThrow(InvalidOtpFormatError);
    }
  });
});
