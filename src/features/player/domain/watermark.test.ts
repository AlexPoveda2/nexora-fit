import { watermarkPosition, type WatermarkPosition } from "./watermark";

const zone = ({ vertical, horizontal }: WatermarkPosition) => `${vertical}-${horizontal}`;

it("empieza arriba a la izquierda y salta a la esquina opuesta", () => {
  expect(watermarkPosition(0)).toEqual({ vertical: "top", horizontal: "left" });
  expect(watermarkPosition(1)).toEqual({ vertical: "bottom", horizontal: "right" });
});

it("nunca repite la zona en dos intervalos seguidos", () => {
  for (let tick = 0; tick < 20; tick += 1) {
    expect(zone(watermarkPosition(tick))).not.toBe(zone(watermarkPosition(tick + 1)));
  }
});

it("recorre 5 zonas distintas y da la vuelta", () => {
  const zones = Array.from({ length: 5 }, (_, tick) => zone(watermarkPosition(tick)));
  expect(new Set(zones).size).toBe(5);
  expect(watermarkPosition(5)).toEqual(watermarkPosition(0));
});

it("tolera ticks negativos o con decimales", () => {
  expect(watermarkPosition(-1)).toEqual(watermarkPosition(4));
  expect(watermarkPosition(2.7)).toEqual(watermarkPosition(2));
});
