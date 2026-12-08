import { isActive, sectionTitle } from "./admin-nav";

describe("isActive", () => {
  it("Inicio solo está activo en /admin", () => {
    expect(isActive("/admin", "/admin")).toBe(true);
    expect(isActive("/admin", "/admin/videos")).toBe(false);
  });

  it("los demás, en su ruta y en las que cuelgan de ella", () => {
    expect(isActive("/admin/videos", "/admin/videos")).toBe(true);
    expect(isActive("/admin/videos", "/admin/videos/BOX-GOL-001")).toBe(true);
    expect(isActive("/admin/videos", "/admin/videosx")).toBe(false);
  });
});

describe("sectionTitle", () => {
  it("es la etiqueta de la sección activa, también de las de «Más»", () => {
    expect(sectionTitle("/admin")).toBe("Inicio");
    expect(sectionTitle("/admin/videos/BOX-GOL-001")).toBe("Videos");
    expect(sectionTitle("/admin/acceso-directo")).toBe("Acceso directo");
  });

  it("sin sección conocida dice «Panel»", () => {
    expect(sectionTitle("/admin/otra")).toBe("Panel");
  });
});
