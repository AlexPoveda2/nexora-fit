import { InvalidOtpFormatError, isChallengeId, normalizeOtpCode } from "./otp-code";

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

describe("isChallengeId", () => {
  it("acepta solo un UUID", () => {
    expect(isChallengeId("6f1c2d1e-7b4a-4c55-9d3e-2a1b0c9d8e7f")).toBe(true);
    expect(isChallengeId("6F1C2D1E-7B4A-4C55-9D3E-2A1B0C9D8E7F")).toBe(true);
    expect(isChallengeId("")).toBe(false);
    expect(isChallengeId("6f1c2d1e-7b4a-4c55-9d3e")).toBe(false);
    expect(isChallengeId("<script>")).toBe(false);
  });
});
