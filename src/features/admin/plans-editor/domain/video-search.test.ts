import { sportsFirst, toVideoSearch, VIDEO_SEARCH_MAX_LENGTH } from "./video-search";

it("toVideoSearch quita espacios y corta en el tope de la API", () => {
  expect(toVideoSearch("  golpe ", "BOX")).toEqual({ q: "golpe", sport: "BOX" });
  expect(toVideoSearch("x".repeat(200), null).q).toHaveLength(VIDEO_SEARCH_MAX_LENGTH);
});

it("sportsFirst pone el deporte del plan primero", () => {
  const sports = [
    { code: "BOX", name: "Boxeo" },
    { code: "CAL", name: "Calistenia" },
    { code: "GEN", name: "General" },
  ];
  expect(sportsFirst(sports, "CAL").map((s) => s.code)).toEqual(["CAL", "BOX", "GEN"]);
  expect(sportsFirst(sports, "XXX")).toEqual(sports);
});
