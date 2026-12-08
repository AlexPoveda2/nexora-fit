/** @jest-environment node */
import { CLIENT_IP_HEADER, PROXY_SECRET_HEADER, clientIpFrom, withClientIp } from "./client-ip";

const SECRET = "s".repeat(32);

describe("clientIpFrom", () => {
  it("toma el último valor de X-Forwarded-For (el que agrega el balanceador)", () => {
    expect(clientIpFrom("203.0.113.30")).toBe("203.0.113.30");
    expect(clientIpFrom("1.1.1.1, 203.0.113.30")).toBe("203.0.113.30");
    expect(clientIpFrom(" 1.1.1.1 ,203.0.113.30 , ")).toBe("203.0.113.30");
  });

  it("con más proxies de confianza, cuenta desde la derecha", () => {
    expect(clientIpFrom("7.7.7.7, 203.0.113.30, 10.0.0.1", 2)).toBe("203.0.113.30");
  });

  it("devuelve null sin X-Forwarded-For o con menos valores que proxies de confianza", () => {
    expect(clientIpFrom(null)).toBeNull();
    expect(clientIpFrom("")).toBeNull();
    expect(clientIpFrom("203.0.113.30", 2)).toBeNull();
  });
});

describe("withClientIp", () => {
  it("manda la IP del visitante con el secreto compartido", () => {
    const headers = withClientIp(
      new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.30", cookie: "nxf_checkout=x" }),
      SECRET,
    );

    expect(headers.get(CLIENT_IP_HEADER)).toBe("203.0.113.30");
    expect(headers.get(PROXY_SECRET_HEADER)).toBe(SECRET);
    expect(headers.get("cookie")).toBe("nxf_checkout=x");
  });

  it("descarta los encabezados propios que mande el navegador", () => {
    const forged = new Headers({
      "x-forwarded-for": "203.0.113.30",
      [CLIENT_IP_HEADER]: "9.9.9.9",
      [PROXY_SECRET_HEADER]: "adivinado",
    });

    const headers = withClientIp(forged, SECRET);

    expect(headers.get(CLIENT_IP_HEADER)).toBe("203.0.113.30");
    expect(headers.get(PROXY_SECRET_HEADER)).toBe(SECRET);
  });

  it("sin secreto configurado o sin IP no manda ninguno de los dos (ni los del navegador)", () => {
    const forged = { [CLIENT_IP_HEADER]: "9.9.9.9", [PROXY_SECRET_HEADER]: "adivinado" };

    for (const headers of [
      withClientIp(new Headers({ ...forged, "x-forwarded-for": "203.0.113.30" }), undefined),
      withClientIp(new Headers(forged), SECRET),
    ]) {
      expect(headers.has(CLIENT_IP_HEADER)).toBe(false);
      expect(headers.has(PROXY_SECRET_HEADER)).toBe(false);
    }
  });
});
