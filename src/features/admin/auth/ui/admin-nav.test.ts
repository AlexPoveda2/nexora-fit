import { isActive, isAdminSection, sectionTitle } from "./admin-nav";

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
    expect(sectionTitle("/admin")).toBe("Dashboard");
    expect(sectionTitle("/admin/videos/BOX-GOL-001")).toBe("Videos");
    expect(sectionTitle("/admin/acceso-directo")).toBe("Acceso directo");
    expect(sectionTitle("/admin/cuenta")).toBe("Mi cuenta");
  });

  it("sin sección conocida dice «Panel»", () => {
    expect(sectionTitle("/admin/otra")).toBe("Panel");
  });
});

describe("isAdminSection", () => {
  it("reconoce las secciones del panel y lo que cuelga de ellas", () => {
    expect(isAdminSection("/admin/ordenes")).toBe(true);
    expect(isAdminSection("/admin/alumnos/123")).toBe(true);
    expect(isAdminSection("/admin/otra")).toBe(false);
  });
});
